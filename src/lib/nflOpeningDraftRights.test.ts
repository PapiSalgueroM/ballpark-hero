import { describe, expect, it } from 'vitest';
import { NFL_2027_LINKED_PICKS } from '@/data/nfl2027PickOwnership';
import { initLeague } from './frontOffice';
import { withGmBlock } from './gmDesk';
import { findPick, ledgerCensus, movePicks } from './gmPicks';
import { keyedRng } from './keyedRng';
import { NFL_DESK_KEYS, expandNflFutureDrafts, nflPicksOf, nflQuickTradePick, openNflDesk, readNflFullDraftLedger } from './nflGmDesk';
import { nflOpeningPickNote, resolveNflOpeningPicks } from './nflOpeningDraftRights';

describe('NFL franchise draft rights', () => {
  it('seeds sourced transfers, conserves seven rounds, and resolves each condition from its own round', () => {
    const league = initLeague(keyedRng('starting draft rights'), { fullDraft: true });
    const ledger = nflPicksOf(openNflDesk(league, 'NYJ'), league);
    expect(ledgerCensus(ledger)).toEqual({ 2026: 224, 2027: 224, 2028: 224 });
    expect(findPick(ledger, '2026:1:IND')?.holder).toBe('NYJ');
    expect(findPick(ledger, '2027:1:IND')?.holder).toBe('IND');

    const orders = Array.from({ length: 7 }, () => Object.keys(league.teams));
    for (const group of NFL_2027_LINKED_PICKS) {
      const [later, earlier] = group.originalTeams;
      orders[group.round - 1] = [earlier, ...orders[group.round - 1].filter(team => team !== earlier && team !== later), later];
    }
    const resolved = resolveNflOpeningPicks(ledger, league.season, orders);
    for (const { round, originalTeams: [later, earlier], earlierOwner, laterOwner } of NFL_2027_LINKED_PICKS) {
      const next = findPick(resolved, `2026:${round}:${earlier}`)!;
      expect(next.holder).toBe(earlierOwner);
      expect(findPick(resolved, `2026:${round}:${later}`)?.holder).toBe(laterOwner);
      expect(nflOpeningPickNote(next)).toBeUndefined();
      expect(nflOpeningPickNote(next, true)).toContain(earlierOwner);
    }
    expect(findPick(resolved, '2026:1:IND')?.holder).toBe('NYJ');
  });

  it('keeps conditional rights off the quick trade desk until the draft order is set', () => {
    const league = initLeague(keyedRng('quick trade conditional'), { fullDraft: true });
    const ledger = nflPicksOf(openNflDesk(league, 'DAL'), league);
    for (const right of NFL_2027_LINKED_PICKS) {
      for (const orig of right.originalTeams) {
        const pick = findPick(ledger, `2026:${right.round}:${orig}`)!;
        const only = { v: 1 as const, picks: [pick] };
        expect(nflQuickTradePick(only, pick.holder, league.season, true)).toBeUndefined();
        expect(nflQuickTradePick(only, pick.holder, league.season)).toBe(pick);
      }
    }
  });

  it('extends a legacy career after its draft without reseeding history or moving traded rights', () => {
    const league = initLeague(keyedRng('legacy draft rollover'));
    league.season = 2027;
    const desk = openNflDesk(league, 'SEA');
    const ledger = movePicks(nflPicksOf(desk, league), ['2027:2:SEA', '2028:1:SEA'], 'CLE');
    const expanded = expandNflFutureDrafts(league, withGmBlock(desk, NFL_DESK_KEYS.picks, ledger));
    const next = readNflFullDraftLedger(expanded, league)!;
    expect(league.fullDraft).toBe(1);
    expect(league.openingDraftRights).toBeUndefined();
    expect(ledgerCensus(next)).toEqual({ 2027: 224, 2028: 224, 2029: 224 });
    expect(findPick(next, '2027:2:SEA')?.holder).toBe('CLE');
    expect(findPick(next, '2028:1:SEA')?.holder).toBe('CLE');
    expect(findPick(next, '2027:7:SEA')?.holder).toBe('SEA');
    expect(league.teams.SEA.picks).toEqual([1, 3, 4, 5, 6, 7]);
    expect(expandNflFutureDrafts(league, expanded)).toBe(expanded);
  });
});
