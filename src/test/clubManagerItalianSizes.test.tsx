import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CareerState, CustomClubSpec } from '@/lib/clubManager';
import { SerieBField } from '@/components/club-manager/SerieBField';
import { italianEntrants, italianFirstClubs, italianSecondClubs } from '@/lib/clubManagerItalianSlot';
import { italianChanges, italianMembership } from '@/lib/clubManagerItalianPyramid';
import { italianSecondOrder2010, italianSerieBOrder } from '@/lib/clubManagerItalianMovement';
import { serieBSize } from '@/lib/clubManagerItalianSizes';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';

const founder = { leagueId: 'seriea2010', name: 'Rowan Borough', replacedClub: 'Cesena' } as CustomClubSpec;
const original = italianFirstClubs(founder)!;
const upper = [...original.filter(c => c !== founder.name), italianEntrants[0]];
const lower = [...italianSecondClubs.slice(0, 18), ...italianEntrants.slice(1), founder.name];

function ladder(clubs: string[], season: number): LeagueFinish {
  const results: LeagueFinish['results'] = {};
  const table = clubs.map((club, i) => {
    for (const [j, other] of clubs.entries()) if (j !== i) results[club + '|' + other] = i < j ? [2, 0] : [0, 2];
    const w = 2 * (clubs.length - 1 - i), l = 2 * i;
    return { club, w, l, d: 0, gf: 2 * w, ga: 2 * l, pts: w * 3 };
  });
  return { clubs, results, table, season };
}

type Changes = NonNullable<ReturnType<typeof italianChanges>>;
function game(season = 8, previous?: Changes) {
  const a = ladder(previous?.top ?? upper, season);
  const b = ladder(previous?.second ?? lower, season);
  return { season, startYear: 2010, eraId: 'era2010', historicalItalianPyramid: 1,
    expandedItalianPlayoffs: 1, italianLeagueSizes: 1, italianReserveClubs: previous?.waiting,
    worldSeed: 1049, clubStrengths: {}, clubName: founder.name, sandbox: true,
    customClub: { ...founder, leagueId: 'serieb2010' }, leagueClubs: b.clubs,
    leagueOverrides: { seriea2010: a.clubs, serieb2010: b.clubs },
    world: { seriea2010: { table: a.table, round: 38 } }, table: b.table,
    pairResults: { seriea2010: a.results, serieb2010: b.results } } as unknown as CareerState;
}

describe('Serie B field sizes for a new 2010 career', () => {
  it('keeps the closing 2017/18 table intact and restores exactly one side a year later', () => {
    const first = game();
    const copy = structuredClone(first);
    const small = italianChanges(first)!;
    expect(first).toEqual(copy);
    expect(small.waiting).toEqual(lower.slice(-4, -1));
    expect(small.second).toHaveLength(19);
    expect(small.second).toContain(founder.name);
    expect(small.top).toHaveLength(20);
    const second = game(9, small);
    const full = italianChanges(second)!;
    expect(full.returning).toEqual(small.waiting![0]);
    expect(full.waiting).toEqual(small.waiting!.slice(1));
    expect(full.second).toHaveLength(20);
    expect(full.second).toContain(full.returning);
    const third = italianChanges(game(10, full))!;
    expect(third.second).toHaveLength(20);
    expect(third.returning).toBeUndefined();
    const all = [...third.top, ...third.second, ...third.waiting!];
    expect(all).toHaveLength(42);
    expect(new Set(all)).toEqual(new Set([...upper, ...lower]));
    expect(all).not.toContain('Cesena');
  });

  it('keeps signed jobs and dismissal offers open without changing promotion', () => {
    const s = game();
    const plain = italianChanges(s)!;
    s.jobHunt = { summerMove: { club: lower.at(-2) } } as CareerState['jobHunt'];
    const agreed = italianChanges(s)!;
    expect(agreed.waiting).toEqual(lower.slice(-5, -2));
    expect(agreed.top).toEqual(plain.top);
    expect(agreed.playoffs).toEqual(plain.playoffs);
    delete s.jobHunt;
    s.wilderness = { offers: [{ club: lower.at(-3) }] } as CareerState['wilderness'];
    expect(italianChanges(s)!.waiting).toEqual([lower.at(-5), lower.at(-4), lower.at(-2)]);
  });

  it('does not change a 22-team career without the new option', () => {
    const state = game();
    delete state.italianLeagueSizes;
    const prior = italianChanges(state)!;
    expect(prior.waiting).toBeUndefined();
    expect(prior.second).toHaveLength(22);
    const next = game(9, prior);
    delete next.italianLeagueSizes;
    expect(italianChanges(next)!.second).toHaveLength(22);
    expect(italianMembership({ ...next, italianLeagueSizes: 1 })).toBeNull();
    expect(italianMembership({ ...next, italianReserveClubs: [] })).toBeNull();
  });

  it('rejects mismatched editions, missing clubs, duplicate slots and a reserve manager', () => {
    const next = italianChanges(game())!;
    const s = game(9, next);
    expect(italianMembership(s)).toBeTruthy();
    const [a,b] = s.italianReserveClubs!;
    for (const reserve of [undefined, [], [a,b], [a,a,b], [a,b,'Cesena'], [a,b,founder.name], [a,b,'Chelsea'], [a,b,next.top[0]]]) {
      expect(italianMembership({ ...s, italianReserveClubs: reserve })).toBeNull();
    }
    for (const bad of [{ italianLeagueSizes: 2 }, { expandedItalianPlayoffs: undefined },
      { italianLeagueSizes: undefined }, { season: 10 }, { season: 8 }, { jobHunt: { summerMove: { club: a } } }]) {
      expect(italianMembership({ ...s, ...bad } as CareerState)).toBeNull();
    }
  });

  it.each([19, 20])('requires every home and away result for %i clubs', n => {
    const full = ladder(lower.slice(0, n), n === 19 ? 9 : 10);
    expect(italianSecondOrder2010(full, 9)).toBeNull();
    expect(italianSerieBOrder(full, 9)).toEqual(full.table);
    delete full.results[Object.keys(full.results)[0]];
    expect(italianSerieBOrder(full, 9)).toBeNull();
  });

  it('leaves an incomplete season in place and does not offer a phantom return', () => {
    expect([1, 7, 8, 9, 10, 11, 20].map(serieBSize)).toEqual([22, 22, 22, 19, 20, 20, 20]);
    const s = game(9, italianChanges(game())!);
    s.table.at(-1)!.pts++;
    expect(italianChanges(s)).toBeNull();
  });

  it('explains both summers and keeps the fixed-field label for older saves', () => {
    const small = italianChanges(game())!;
    const saved = game(9, small);
    const { rerender } = render(<SerieBField career={game()} next={small} />);
    expect(screen.getByText(/19 clubs/)).toBeTruthy();
    expect(screen.getByText(/36 games/)).toBeTruthy();
    rerender(<SerieBField career={saved} />);
    expect(screen.getByText(/36 games over 38 rounds/).textContent).toContain(small.waiting![0]);
    rerender(<SerieBField career={saved} next={italianChanges(saved)!} />);
    expect(screen.getByText(/return to Serie B/).textContent).toContain(small.waiting![0]);
    rerender(<SerieBField career={{ season: 9 }} />);
    expect(screen.getByText(/stays at 22 clubs/)).toBeTruthy();
  });
});
