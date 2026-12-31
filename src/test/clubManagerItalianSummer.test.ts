import { expect, it } from 'vitest';
import { ERA_LEAGUES, leaguePosition, type CareerState, type SeasonSummary } from '@/lib/clubManager';
import { FRANCE_2010 } from '@/data/clubManagerFrance2010';
import { bookItalianLoans2010 } from '@/lib/clubManagerItalianLoans';
import { italianPlayingDay2010, openItalianLoanSeason2010, prepareItalianReturns2010 } from '@/lib/clubManagerItalianSummer';
import { compactWorldRoster, readWorldRoster, recordWorldRosterTransfer } from '@/lib/clubManagerWorldRoster';

const clubs = ERA_LEAGUES.era2010.find(t => t.id === 'seriea2010')!.clubs;
function opening(clubName = 'Juventus') {
  return { clubName, leagueClubs: [...clubs], startYear: 2010, eraId: 'era2010', week: 0, season: 1,
    historicalRoster: FRANCE_2010, calendar: [], squad: [], loanedOut: [], pendingSummary: null,
    worldSeed: 0, worldRoster: { version: 1, eraId: 'era2010', records: [] } } as unknown as CareerState;
}

function review(base: CareerState) {
  const results: Record<string, [number, number]> = {};
  for (const a of clubs) for (const b of clubs) if (a !== b) results[a + '|' + b] = [0, 0];
  const state = { ...base, week: 38, calendar: Array.from({ length: 38 }, () => ({ type: 'league' })) as CareerState['calendar'],
    table: clubs.map(club => ({ club, w: 0, d: 38, l: 0, gf: 0, ga: 0, pts: 38 })), pairResults: { seriea2010: results } };
  const pendingSummary = { season: 1, club: state.clubName, points: 38, position: leaguePosition(state),
    wins: 0, draws: 38, losses: 0, gf: 0, ga: 0 } as SeasonSummary;
  return { ...state, pendingSummary };
}

it('keeps the parent contracts out of the active league, even over the January switch', () => {
  const state = opening();
  const before = JSON.stringify(state);
  const plan = JSON.parse(JSON.stringify(openItalianLoanSeason2010(state)));
  for (const [date, expected] of [['2011-01-23', 'Siena'], ['2011-01-24', 'Grosseto'], ['2011-06-30', 'Juventus']]) {
    const day = italianPlayingDay2010(state, plan, date)!;
    const where = ['Juventus', 'Siena', 'Grosseto'].filter(c => day.club(c, []).some(p => p.name === 'Ciro Immobile'));
    expect(where).toEqual([expected]);
    expect(readWorldRoster(state)?.records).toHaveLength(0);
  }
  expect(JSON.stringify(state)).toBe(before);
  expect(prepareItalianReturns2010(state, plan)).toBeNull();
});

it('uses the last borrower exactly once and never creates a purchase, recall or extension', () => {
  const state = opening();
  const plan = openItalianLoanSeason2010(state)!;
  const old = review(state);
  const before = JSON.stringify(old);
  const result = prepareItalianReturns2010(old, plan)!;
  expect(result.loanedOut?.find(l => l.player.name === 'Ciro Immobile')?.club).toBe('Grosseto');
  expect(result.loanedOut?.find(l => l.player.name === 'Raffaele Alcibiade')?.club).toBe('Gubbio');
  expect(result.loanedOut).toHaveLength(4);
  for (const l of result.loanedOut!) {
    expect(l.player.openingLoan?.endDate).toBe('2011-06-30');
    expect(l.fee).toBe(0);
    expect(l.optionFee).toBeUndefined();
    expect(l.recallFee).toBeUndefined();
  }
  expect(readWorldRoster(result)?.records).toHaveLength(78);
  expect(prepareItalianReturns2010(result, plan)).toBeNull();
  expect(JSON.stringify(old)).toBe(before);
});

it('does not grant a second loan to Matute or carry a January borrower into the summer', () => {
  const state = opening('Udinese');
  const plan = openItalianLoanSeason2010(state)!;
  const result = prepareItalianReturns2010(review(state), plan)!;
  expect(result.squad.map(p => p.name)).toEqual(['Kelvin Matute']);
  expect(result.squad[0].openingLoan).toBeUndefined();
  expect(result.loanedOut).toHaveLength(6);
  expect(result.loanedOut?.some(l => l.club === 'Triestina' && l.player.name === 'Kelvin Matute')).toBe(false);
});

it('does not accept the wrong career, a modified table, an unfinished calendar or stale review', () => {
  const state = opening();
  const plan = openItalianLoanSeason2010(state)!;
  const last = review(state);
  expect(openItalianLoanSeason2010(last)).toBeNull();
  for (const wrong of [{ startYear: 2005 }, { clubName: 'Brescia' }, { historicalRoster: undefined }, { worldSeed: 4 },
    { season: 2 }, { week: 37 }, { week: 39 }, { pairResults: {} }, { pendingSummary: null }, { worldRoster: undefined },
    { pendingSummary: { ...last.pendingSummary, points: 39 } }, { pendingSummary: { ...last.pendingSummary, position: 0 } }]) {
    expect(prepareItalianReturns2010({ ...last, ...wrong }, plan)).toBeNull();
  }
  const table = last.table.map((r, i) => i ? r : { ...r, gf: 1 });
  expect(prepareItalianReturns2010({ ...last, table }, plan)).toBeNull();
  expect(prepareItalianReturns2010(last, { ...plan, seed: -1 })).toBeNull();
  expect(prepareItalianReturns2010(last, { ...plan, version: 2 } as unknown as typeof plan)).toBeNull();
});

it.each(['release', 'retire', 'permanent'] as const)('preserves an existing %s and refuses a partial batch', kind => {
  const state = opening();
  const plan = openItalianLoanSeason2010(state)!;
  const last = review(state);
  const incoming = bookItalianLoans2010(state)!.records.find(r => r.player.name === 'Ciro Immobile')!;
  const current = recordWorldRosterTransfer({ ...last, worldRoster: { ...state.worldRoster!, records: [incoming] } },
    { kind, player: incoming.player, from: 'Juventus', to: kind === 'permanent' ? 'AC Milan' : null });
  const copy = JSON.parse(JSON.stringify(current));
  const before = JSON.stringify(copy);
  expect(readWorldRoster(copy)?.records[0].owner).toBe(kind === 'permanent' ? 'AC Milan' : null);
  expect(prepareItalianReturns2010(copy, plan)).toBeNull();
  expect(JSON.stringify(copy)).toBe(before);
});

it('retains unrelated packed records and refuses an unkeyed duplicate or retirement', () => {
  const state = opening();
  const plan = openItalianLoanSeason2010(state)!;
  const last = review(state);
  const row = bookItalianLoans2010(state)!.records[0];
  const conflict = { ...row.player, worldRosterKey: undefined };
  expect(prepareItalianReturns2010({ ...last, squad: [conflict] }, plan)).toBeNull();
  expect(prepareItalianReturns2010({ ...last, retiredNames: [conflict.name] }, plan)).toBeNull();
  const unrelated = recordWorldRosterTransfer(last, { kind: 'retire', from: state.clubName, to: null,
    player: { ...conflict, name: 'Separate player', id: 'test-retired' } });
  const stored = compactWorldRoster(readWorldRoster(unrelated)!);
  expect(stored.packedRecords).toBeTruthy();
  const ready = prepareItalianReturns2010({ ...last, worldRoster: stored }, plan)!;
  const records = readWorldRoster(ready)!.records;
  expect(records).toHaveLength(79);
  expect(records[0]).toEqual(readWorldRoster(unrelated)!.records[0]);
});
