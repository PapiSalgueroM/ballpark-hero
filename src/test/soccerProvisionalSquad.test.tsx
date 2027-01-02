import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProvisionalSquad, SquadChange } from '@/components/soccer-career/ProvisionalSquad';
import { type IntlTournament, tournamentForYear } from '@/lib/soccerInternational';
import { pickSquad } from '@/lib/soccerInternationalSquads';
import { readProvisional } from '@/lib/soccerProvisionalSquad';

afterEach(cleanup);

function tournament(earlier: boolean, later: boolean, position = 'RW', year = 2026) {
  const nation = 'Brazil';
  const squad = (selected: boolean) => pickSquad(nation, { position, age: 24, overall: selected ? 98 : 46,
    isCaptain: selected, lastGoals: 0, lastRating: 7 }, year, () => 0.45);
  return { nation, year, qualified: true, name: tournamentForYear(nation, year)!.name,
    provisional: { v: 1, year, nation, position, selection: squad(earlier) }, squad: squad(later) } as IntlTournament;
}

describe('The two saved national team selections', () => {
  it.each([
    [2006, 'ST', 'forwards', 6], [2010, 'GK', 'goalkeepers', 3],
    [2014, 'CB', 'defenders', 9], [2020, 'CDM', 'midfielders', 8], [2026, 'RW', 'forwards', 6],
  ] as const)('shows the saved %i XI and a single place for the %s', (year, position, group, places) => {
    const t = tournament(true, false, position, year);
    const copy = JSON.stringify(t);
    const board = readProvisional(JSON.parse(copy))!;
    expect(board).toMatchObject({ position, group, places, starting: true, call: { called: true, myRank: 1 } });
    const { container } = render(<ProvisionalSquad board={board} nation={t.nation} tournament={t.name} />);
    const summary = container.querySelector('summary')!;
    expect(summary.textContent).toContain('In the starting XI · #1 of ' + (places * 2 + 2) + ' ' + group);
    expect(container.querySelector('details')!.open).toBe(false);
    fireEvent.click(summary);
    const xi = screen.getByRole('list', { name: 'Provisional XI' });
    expect(within(xi).getAllByRole('listitem')).toHaveLength(11);
    expect(within(xi).getByText('You').parentElement!.textContent).toContain(position);
    for (const player of board.players) expect(xi.textContent).toContain(player.name);
    expect(container.textContent).toContain('Your score ' + board.call.myScore + ' · Cutoff ' + board.call.cutScore);
    expect(container.textContent).not.toMatch(/missed the final|Final score|Winner|Rank among/);
    expect(readProvisional(t)).toEqual(board);
    expect(JSON.stringify(t)).toBe(copy);
  });

  it.each([
    [true, false, 'You missed the final cut.'], [false, true, 'You made the cut after missing the provisional squad.'],
    [false, false, 'You stayed outside the squad.'], [true, true, 'You kept your spot.'],
  ] as const)('compares provisional %s to final %s without guessing from rounded scores', (early, late, message) => {
    const t = tournament(early, late);
    const first = t.provisional!.selection;
    const final = t.squad!;
    first.myScore = first.cutScore;
    final.myScore = final.cutScore;
    const { container } = render(<SquadChange tournament={t} />);
    expect(container.textContent).toContain(message);
    expect(container.textContent).toContain('#' + first.myRank + ' to #' + final.myRank + ' · 6 spots');
    expect(container.textContent).toContain('Final score ' + final.myScore + ' · Cutoff ' + final.cutScore);
  });

  it('keeps old summers playable without inventing a missing selection or fixing a damaged one', () => {
    expect(readProvisional(null)).toBeNull();
    expect(readProvisional(undefined)).toBeNull();
    const t = tournament(false, true);
    const p = t.provisional!;
    const call = p.selection;
    const xi = call.xi!;
    const invalid = [
      { ...t, provisional: undefined }, { ...t, qualified: false }, { ...t, squad: undefined },
      { ...t, nation: 'Argentina' }, { ...t, year: 2022 }, { ...t, name: 'Unknown cup' },
      { ...t, squad: { ...t.squad!, myRank: -1 } },
      ...[{ nation: 'England' }, { year: 2010 }, { position: 'GK' },
        ...[{ called: true }, { poolSize: 0 }, { myRank: 15 }, { myScore: call.cutScore + 1 },
          { cutScore: NaN }, { xi: undefined }, { xi: { ...xi, att: [] } },
          { xi: { ...xi, mySlot: 'RW' } }, { xi: { ...xi, gk: [{ ...xi.gk[0], slot: 'RB' }] } },
          { xi: { ...xi, def: xi.def.map(m => ({ ...m, slot: 'XX' })) } }, { xi: { ...xi, gk: [{ ...xi.gk[0], name: '' }] } },
        ].map(patch => ({ selection: { ...call, ...patch } }))].map(patch => ({ ...t, provisional: { ...p, ...patch } })),
    ];
    for (const summer of invalid) {
      const saved = JSON.stringify(summer);
      expect(readProvisional(summer)).toBeNull();
      const view = render(<SquadChange tournament={summer} />);
      expect(view.container.textContent).toBe('');
      expect(JSON.stringify(summer)).toBe(saved);
      view.unmount();
    }
  });
});
