import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  acceptBid, activeRelegationExit, beginLeagueCoachSeason, buyerPool, finishSeason, generateIncomingBids, loadCareer,
  loanOutPlayer, playNextEntry, registerLeagueOverrides, rejectBid, relegationRenewalLocked,
  relegationRenewalTerms, renewContract, renewContractWithClause, renewContractWithRelegationTerms,
  renewalTerms, sellValue, startCareer, startNextSeason, wageBill, type CareerState, type TableRow,
} from '@/lib/clubManager';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import '@/lib/clubManagerTactics';

function seeded<T>(seed: number, act: () => T): T {
  const old = Math.random;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return act(); } finally { Math.random = old; }
}

// Staged home and away results: each higher placed club beats every lower club twice.
function finalTable(rows: TableRow[], club?: string, place = 1): TableRow[] {
  const names = rows.map(r => r.club).filter(n => n !== club);
  if (club) names.splice(place - 1, 0, club);
  return names.map((name, i) => {
    const w = 2 * (names.length - i - 1), l = 2 * i;
    return { club: name, w, d: 0, l, gf: w, ga: l, pts: w * 3 };
  });
}

function review(input: CareerState, place: number) {
  const state = structuredClone(input);
  registerLeagueOverrides(state.leagueOverrides ?? null);
  state.week = state.calendar.length;
  state.table = finalTable(state.table, state.clubName, place);
  state.world!.championship.table = finalTable(state.world!.championship.table);
  return seeded(40, () => finishSeason(state)).state;
}

const summer = (state: CareerState, destination?: string) => seeded(72, () => startNextSeason(state, destination));
const player = (s: CareerState, id: string) => s.squad.find(p => p.id === id)!;

describe('Club Manager senior relegation renewal', () => {
  let opening: CareerState, signed: CareerState, ordinary: CareerState, down: CareerState, up: CareerState;
  let id: string;
  beforeAll(() => {
    opening = seeded(9, () => startCareer('Everton'));
    id = opening.squad.find(p => p.name === 'Jarrad Branthwaite')!.id;
    signed = renewContractWithRelegationTerms(opening, id)!;
    ordinary = renewContract(opening, id)!;
    down = summer(review(signed, 20));
    up = summer(review(signed, 17));
  });

  it('charges the same signing fee exactly once, shows both future numbers and replaces competing clauses', () => {
    const p = player(opening, id), terms = renewalTerms(p);
    const quote = relegationRenewalTerms(opening, id)!;
    expect(quote).toEqual({ ...terms, relegatedWage: Math.round(terms.wage * 0.75), exitFee: Math.round(sellValue(p) * 8) / 10 });
    expect(signed.budget).toBe(ordinary.budget);
    expect(signed.budget).toBeCloseTo(opening.budget - terms.fee);
    expect(wageBill(signed)).toBe(wageBill(ordinary));
    expect(activeRelegationExit(signed, player(signed, id))).toBeNull();
    const fixed = renewContractWithClause(opening, id)!;
    expect(player(renewContractWithRelegationTerms(fixed, id)!, id).releaseClause).toBeUndefined();
    for (const renew of [renewContract, renewContractWithClause]) {
      expect(player(renew(signed, id)!, id).relegationTerms).toBeUndefined();
    }
    expect(renewContractWithRelegationTerms({ ...opening, budget: 0 }, id)).toBeNull();
    expect(player(opening, id).relegationTerms).toBeUndefined();
  });

  it('activates only at the actual paired division move, once, on a retained contract', () => {
    const s = player(signed, id), terms = s.relegationTerms!;
    expect(down.leagueOverrides!.championship).toContain('Everton');
    expect(up.leagueOverrides!.championship).not.toContain('Everton');
    expect(player(up, id)).toMatchObject({ wage: s.wage, relegationTerms: terms });
    expect(player(down, id)).toMatchObject({ wage: terms.relegatedWage, relegationTerms: { ...terms, activatedSeason: 2 } });
    const comparison = summer(review(ordinary, 20));
    expect(wageBill(comparison) - wageBill(down)).toBe(s.wage! - terms.relegatedWage);
    expect(down.budget).toBe(comparison.budget);
    const repeated = summer(review(signed, 20));
    expect(player(repeated, id)).toEqual(player(down, id));
    expect(repeated.budget).toBe(down.budget);
    expect(player(summer(down), id).wage).toBe(terms.relegatedWage);
    expect(activeRelegationExit(up, player(up, id))).toBeNull();
    const window = loadCareer(JSON.stringify(down))!;
    expect(player(window, id).relegationTerms).toEqual(player(down, id).relegationTerms);
    expect(relegationRenewalLocked(window, player(window, id))).toBe(true);
    for (const renew of [renewContract, renewContractWithClause, renewContractWithRelegationTerms]) expect(renew(window, id)).toBeNull();
  });

  it('rejects unconfirmed standings in either division', () => {
    const end = review(signed, 20);
    const unfinished = structuredClone(end);
    unfinished.table[0].w--;
    expect(player(summer(unfinished), id).wage).toBe(player(signed, id).wage);
    const partialSecond = structuredClone(end);
    partialSecond.world!.championship.table[0].w--;
    expect(player(summer(partialSecond), id).wage).toBe(player(signed, id).wage);
  });

  it('rejects stale reviews, borrowed players and riders from another club', () => {
    const end = review(signed, 20);
    expect(player(summer({ ...end, pendingSummary: null }), id).relegationTerms?.activatedSeason).toBeUndefined();
    expect(renewContractWithRelegationTerms(end, id)).toBeNull();
    expect(renewContract(end, id)).toBeNull();
    const borrowed = structuredClone(opening);
    player(borrowed, id).onLoan = true;
    expect(renewContractWithRelegationTerms(borrowed, id)).toBeNull();
    const wrong = structuredClone(end);
    player(wrong, id).relegationTerms!.club = 'Aston Villa';
    expect(player(summer(wrong), id).wage).toBe(player(signed, id).wage);
  });

  it('keeps the reduced wage with the relegated employer when a manager moves', () => {
    const end = review(signed, 20);
    const otherJob = summer(end, 'Arsenal');
    expect(otherJob.clubName).toBe('Arsenal');
    expect(otherJob.squad.some(p => p.id === id && p.name === player(end, id).name)).toBe(false);
    expect(worldRosterView(otherJob)?.records.find(r => r.player.name === player(end, id).name)).toMatchObject({
      owner: 'Everton', player: { wage: player(down, id).wage, relegationTerms: { activatedSeason: 2 } },
    });
  });

  it('waits for the Bundesliga playoff, then honors the winning side of the tie', () => {
    const hamburg = seeded(9, () => startCareer('Hamburg', 'now', undefined, undefined, undefined, undefined, { bundesligaPlayoff: true }));
    const holder = hamburg.squad.find(p => p.age <= 28 && relegationRenewalTerms(hamburg, p.id))!;
    const staged = renewContractWithRelegationTerms(hamburg, holder.id)!;
    staged.week = staged.calendar.length;
    staged.table = finalTable(staged.table, 'Hamburg', 16);
    const second = staged.world!.bundesliga2;
    second.table = finalTable(second.table, 'Hertha BSC', 3);
    second.round = 34;
    staged.bundesligaPlayoff = { season: 1, tie: { home: 'Hamburg', away: 'Hertha BSC', homeGoals: null, awayGoals: null, winner: null } };
    expect(startNextSeason(staged)).toBe(staged);
    expect(activeRelegationExit(staged, player(staged, holder.id))).toBeNull();
    for (const winner of ['Hamburg', 'Hertha BSC']) {
      registerLeagueOverrides(staged.leagueOverrides ?? null);
      const settled = structuredClone(staged);
      const drops = winner === 'Hertha BSC';
      Object.assign(settled.bundesligaPlayoff!.tie, { homeGoals: drops ? 0 : 1, awayGoals: drops ? 1 : 0, winner });
      const reviewed = seeded(19, () => finishSeason(settled)).state;
      const next = summer(reviewed);
      const p = player(next, holder.id);
      expect(next.leagueOverrides!.bundesliga2.includes('Hamburg')).toBe(drops);
      expect(activeRelegationExit(next, p)).toBe(drops ? p.relegationTerms!.exitFee : null);
      expect(p.wage).toBe(drops ? p.relegationTerms!.relegatedWage : player(staged, holder.id).wage);
    }
  });

  it('handles returning loans after the buy option and keeps the contracted owner on the player', () => {
    const lent = seeded(15, () => loanOutPlayer(opening, id, 'Arsenal', 1, 'straight'))!;
    const renewed = renewContractWithRelegationTerms(lent, id)!;
    const loan = renewed.loanedOut!.find(l => l.player.id === id)!;
    expect(loan.player.relegationTerms).toEqual(player(signed, id).relegationTerms);
    const returned = summer(review(renewed, 20));
    expect(player(returned, id).wage).toBe(loan.player.relegationTerms!.relegatedWage);
    expect(activeRelegationExit(returned, player(returned, id))).toBe(loan.player.relegationTerms!.exitFee);
    const withOption = structuredClone(renewed);
    const option = withOption.loanedOut!.find(l => l.player.id === id)!;
    option.optionFee = 25;
    option.player.rating = 82;
    const reviewed = review(withOption, 20);
    let bought: CareerState | undefined;
    for (let seed = 1; seed <= 24 && !bought; seed++) {
      const attempt = seeded(seed * 2654435761, () => startNextSeason(reviewed));
      if (attempt.transferLog?.some(t => t.name === option.player.name && !t.loan && t.to === 'Arsenal')) bought = attempt;
    }
    expect(bought).toBeDefined();
    expect(bought!.squad.find(p => p.id === id && p.name === option.player.name)).toBeUndefined();
    const buyerRecord = worldRosterView(bought!)!.records.find(row => row.player.name === option.player.name)!;
    expect(buyerRecord.owner).toBe('Arsenal');
    expect(buyerRecord.player.wage).toBe(option.player.wage);
    expect(buyerRecord.player.relegationTerms).toBeUndefined();
  });

  it('settles a real affordable offer through the sale ledger and protects wage, cash and roster floors at deadline', () => {
    const window = structuredClone(down);
    const p = player(window, id);
    p.sellOnOwed = { club: 'Fulham', pct: 20 };
    p.transferStatus = 'blocked';
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
    try { generateIncomingBids(window); } finally { roll.mockRestore(); }
    const bid = window.incomingBids!.find(b => b.playerId === id)!;
    expect(bid).toMatchObject({ playerName: p.name, offer: p.relegationTerms!.exitFee, clauseMet: true, relegationExit: true });
    expect(buyerPool(window).find(club => club.name === bid.club)!.budget).toBeGreaterThanOrEqual(bid.offer);
    expect(rejectBid(window, id)).toBe(window);
    expect(loanOutPlayer(window, id, 'Arsenal', 1)).toBeNull();
    const tiny = { ...window, squad: [p, ...window.squad.filter(man => man.id !== id).slice(0, 13)] };
    expect(acceptBid(tiny, id)).toBeNull();
    expect(acceptBid({ ...window, transferWindow: 'january' }, id)).toBeNull();
    for (const replacement of [{ ...bid, offer: bid.offer + 1 }, { ...bid, club: 'Nonexistent FC' }, { ...bid, loan: true }]) {
      expect(acceptBid({ ...window, incomingBids: [replacement] }, id)).toBeNull();
    }
    const sold = acceptBid(window, id)!;
    const net = Math.round((bid.offer - Math.round(bid.offer * 0.2 * 10) / 10) * 10) / 10;
    expect(sold.budget).toBeCloseTo(window.budget + net, 1);
    expect(wageBill(sold)).toBe(wageBill(window) - p.wage!);
    expect(sold.seasonSignings.at(-1)).toMatchObject({ name: p.name, fee: net, dir: 'out' });
    expect(sold.transferLog).toContainEqual(expect.objectContaining({ from: 'Everton', to: bid.club, name: p.name, fee: bid.offer }));
    expect(sold.xiIds).not.toContain(id);
    const transfer = worldRosterView(sold)?.records.find(r => r.player.name === p.name);
    expect(transfer?.owner).toBe(bid.club);
    expect(transfer!.player.relegationTerms).toBeUndefined();
    expect(acceptBid(sold, id)).toBeNull();
    window.windowWeeksLeft = 1;
    const deadline = seeded(88, () => playNextEntry(window, { skipHalftime: true })).state;
    expect(deadline.transferWindow).toBeNull();
    expect(deadline.squad.some(man => man.id === id)).toBe(false);
    expect(deadline.seasonSignings).toContainEqual({ name: p.name, dir: 'out', fee: net });
  });

  it('keeps the player and reduced wage when the summer ends without a bid', () => {
    const window = structuredClone(down);
    window.windowWeeksLeft = 1;
    window.incomingBids = [];
    const after = seeded(88, () => playNextEntry(window, { skipHalftime: true })).state;
    const p = player(after, id);
    expect(after.transferWindow).toBeNull();
    expect(p.wage).toBe(p.relegationTerms!.relegatedWage);
    expect(activeRelegationExit(after, p)).toBeNull();
    expect(relegationRenewalLocked(after, p)).toBe(false);
    const january = { ...after, transferWindow: 'january' as const };
    expect(activeRelegationExit(january, p)).toBeNull();
    expect(player(renewContract(january, id)!, id).relegationTerms).toBeUndefined();
  });

  it('requires a qualifying club with funds even when the window draws interest', () => {
    const high = structuredClone(opening);
    high.budget = 1000;
    player(high, id).value = 1200; // Staged price beyond every buyer in this simulated market.
    const signedHigh = renewContractWithRelegationTerms(high, id)!;
    const window = summer(review(signedHigh, 20));
    const p = player(window, id);
    p.transferStatus = 'blocked';
    const fee = activeRelegationExit(window, p)!;
    expect(fee).toBeGreaterThan(Math.max(...buyerPool(window).map(c => c.budget)));
    const draw = vi.spyOn(Math, 'random').mockReturnValue(0);
    try { generateIncomingBids(window); } finally { draw.mockRestore(); }
    expect(window.incomingBids?.some(b => b.playerId === id)).toBe(false);
    expect(player(window, id).wage).toBe(p.relegationTerms!.relegatedWage);
  });

  // 98d2649dd recorded these outcomes when all elite players used the
  // legacy curve. Keep that projection cache separate from today's one.
  const current = { registerLeagueOverrides, turnOnNoSack, beginLeagueCoachSeason, startCareer,
    renewContractWithRelegationTerms, loadCareer, playNextEntry, finishSeason, startNextSeason, activeRelegationExit };
  let historical: typeof current;
  beforeAll(async () => {
    vi.resetModules();
    vi.doMock('@/lib/clubManagerTrajectory', async () => {
      const rates = await vi.importActual<typeof import('@/lib/clubManagerTrajectory')>('@/lib/clubManagerTrajectory');
      return { ...rates, declineScale: (position: Parameters<typeof rates.declineScale>[0], rating?: number) =>
        rates.declineScale(position, rating, 'legacy') };
    });
    try {
      const engine = await import('@/lib/clubManager');
      const start = await import('@/lib/clubManagerStart');
      await import('@/lib/clubManagerTactics');
      historical = { ...engine, turnOnNoSack: start.turnOnNoSack };
    } finally {
      vi.doUnmock('@/lib/clubManagerTrajectory');
    }
  });
  afterAll(() => { vi.resetModules(); });

  // Separate saves keep the same random draws independent of the previous
  // summer. Hull's 39 points fall on opposite sides of the cut under these rules.
  it.each([
    { club: 'Hull City', modern: false, seed: 1, finish: 17, points: 39, wage: 25, exit: null },
    { club: 'Hull City', modern: false, seed: 2, finish: 20, points: 25, wage: 19, exit: 3.9 },
    { club: 'Hull City', modern: true, seed: 1, finish: 18, points: 39, wage: 19, exit: 3.9 },
    { club: 'Hull City', modern: true, seed: 2, finish: 20, points: 19, wage: 19, exit: 3.9 },
    { club: 'Everton', modern: true, seed: 1, finish: 19, points: 28, wage: 47, exit: 26.5 },
    { club: 'Everton', modern: true, seed: 2, finish: 4, points: 62, wage: 62, exit: null },
    // The current seeded curve changes January market order and the remaining fixtures.
    { club: 'Hull City', modern: true, seed: 1, finish: 15, points: 42, wage: 25, exit: null, currentCurve: true },
    { club: 'Hull City', modern: true, seed: 2, finish: 20, points: 20, wage: 19, exit: 3.9, currentCurve: true },
    { club: 'Everton', modern: true, seed: 1, finish: 19, points: 36, wage: 47, exit: 26.5, currentCurve: true },
    { club: 'Everton', modern: true, seed: 2, finish: 4, points: 62, wage: 62, exit: null, currentCurve: true },
  ])('honors relegation terms after $club finishes $finish (modern $modern, seed $seed, case %#)', row => {
    const { club, modern, seed, finish, points, wage, exit } = row;
    const { registerLeagueOverrides, turnOnNoSack, beginLeagueCoachSeason, startCareer, renewContractWithRelegationTerms,
      loadCareer, playNextEntry, finishSeason, startNextSeason, activeRelegationExit } = !modern || 'currentCurve' in row ? current : historical;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
    try {
      registerLeagueOverrides(null);
      const rules = modern ? { championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
        worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true } as const : undefined;
      const opening = seeded(9, () => turnOnNoSack(beginLeagueCoachSeason(startCareer(club, 'now', undefined, undefined, undefined, undefined, rules))));
      const name = club === 'Hull City' ? 'Mohamed-Ali Cho' : 'Jarrad Branthwaite';
      const holder = opening.squad.find(p => p.name === name)!;
      const deal = renewContractWithRelegationTerms(opening, holder.id)!;
      let state = loadCareer(JSON.stringify(deal))!;
      const next = seeded(seed, () => {
        while (state.week < state.calendar.length) {
          const played = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
          expect(played.week).toBeGreaterThan(state.week);
          state = played;
        }
        expect(state.world!.championship.round).toBe(46);
        expect(state.world!.championship.table.every(r => r.w + r.d + r.l === 46)).toBe(true);
        if (modern) expect(state.championshipPlayoffs).toBeDefined();
        const reviewed = finishSeason(state);
        expect(reviewed.summary).toMatchObject({ position: finish, points });
        return startNextSeason(reviewed.state);
      });
      const current = player(next, holder.id);
      expect(next.leagueOverrides!.championship.includes(club)).toBe(finish >= 18);
      expect(current.wage).toBe(wage);
      expect(activeRelegationExit(next, current)).toBe(exit);
    } finally {
      registerLeagueOverrides(null);
      clock.mockRestore();
    }
  }, 30000);
});
