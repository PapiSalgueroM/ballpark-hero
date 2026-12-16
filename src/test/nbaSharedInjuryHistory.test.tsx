import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NbaSharedInjuryHistory } from '@/components/nba-shared-season/NbaSharedInjuryHistory';
import { hash32, mulberry32 } from '@/lib/leagueCore';
import { simRound } from '@/lib/nbaFrontOffice';
import { nbaSharedInjuryEvent, validNbaSharedInjuryEvents, type NbaSharedInjuryEvent } from '@/lib/nbaSharedInjuries';
import { createNbaSharedSeason } from '@/lib/nbaSharedSeason';

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 26 } as const;

describe('linked NBA athlete injury history', () => {
  it('records a real injury roll and preserves the existing league result and random stream', () => {
    const world = createNbaSharedSeason(options);
    const normal = structuredClone(world.league);
    const observed = structuredClone(world.league);
    const normalRng = mulberry32(hash32(world.seed, 1, 1));
    const observedRng = mulberry32(hash32(world.seed, 1, 1));
    const events: NbaSharedInjuryEvent[] = [];
    const ordinary = simRound(normal, world.team, normalRng);
    const watched = simRound(observed, world.team, observedRng, {
      injuryRounds: (club, player, rounds) => {
        if (club === world.team && player.id === world.athleteId) {
          const event = nbaSharedInjuryEvent(world.id, world, world.league.round, rounds);
          if (event) events.push(event);
        }
        return rounds;
      },
    });

    expect(watched).toEqual(ordinary);
    expect(observed).toEqual(normal);
    expect(observedRng()).toBe(normalRng());
    expect(events).toEqual([expect.objectContaining({
      kind: 'InjuryDiagnosed', version: 1, worldId: world.id,
      actor: { kind: 'simulation', id: `${world.id}:simulation` },
      subject: { kind: 'athlete', id: `${world.id}:athlete:${world.athleteId}` },
      timestamp: { season: 2026, round: 1 }, references: { club: 'BOS' }, payload: { initialRecoveryRounds: 2 },
    })]);
    const played = { ...world, league: { ...observed, round: 2 } };
    expect(validNbaSharedInjuryEvents(world.id, played, events)).toBe(true);
    expect(validNbaSharedInjuryEvents(createNbaSharedSeason({ ...options, slot: 2 }).id, played, events)).toBe(false);
    expect(validNbaSharedInjuryEvents(world.id, played, [...events, ...events])).toBe(false);
    expect(validNbaSharedInjuryEvents(world.id, played, [{ ...events[0], payload: { initialRecoveryRounds: 4 } }])).toBe(false);
    expect(validNbaSharedInjuryEvents(world.id, world, events)).toBe(false);
    expect(validNbaSharedInjuryEvents(world.id, played, undefined)).toBe(true);
  });

  it('shows the original recovery estimate when a season has a record and renders nothing for legacy saves', () => {
    const world = createNbaSharedSeason(options);
    const event = nbaSharedInjuryEvent(world.id, world, 1, 2)!;
    const { rerender } = render(<NbaSharedInjuryHistory />);
    expect(screen.queryByText('Injury history')).not.toBeInTheDocument();
    rerender(<NbaSharedInjuryHistory events={[event]} />);
    fireEvent.click(screen.getByText('Injury history'));
    expect(screen.getByText('Round 1 · Initial recovery estimate 2 rounds')).toBeVisible();
  });
});
