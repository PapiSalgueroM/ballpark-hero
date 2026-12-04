import { describe, expect, it } from 'vitest';
import { FO_TEAMS } from './frontOfficePlayers';
import { NFL_2027_FIXED_TRANSFERS, NFL_2027_LINKED_PICKS, NFL_2027_PENDING_PICKS } from './nfl2027PickOwnership';

describe('2027 NFL opening draft rights', () => {
  const teams = FO_TEAMS.map(team => team.abbr);
  const regularSlots = new Set(teams.flatMap(team =>
    Array.from({ length: 7 }, (_, round) => `${round + 1}:${team}`),
  ));
  const fixedOwners = new Map<string, string>(NFL_2027_FIXED_TRANSFERS.map(([round, origin, owner]) =>
    [`${round}:${origin}`, owner] as const,
  ));

  it('assigns each transfer, linked right and provisional right to a unique regular slot', () => {
    const updatedSlots = [
      ...NFL_2027_FIXED_TRANSFERS.map(([round, origin]) => `${round}:${origin}`),
      ...NFL_2027_PENDING_PICKS.map(([round, origin]) => `${round}:${origin}`),
      ...NFL_2027_LINKED_PICKS.flatMap(({ round, originalTeams }) =>
        originalTeams.map(origin => `${round}:${origin}`),
      ),
    ];
    expect(regularSlots.size).toBe(224);
    expect(new Set(updatedSlots).size).toBe(updatedSlots.length);
    expect(updatedSlots.every(slot => regularSlots.has(slot))).toBe(true);
    expect(NFL_2027_FIXED_TRANSFERS.every(([, origin, owner]) =>
      origin !== owner && teams.includes(owner),
    )).toBe(true);
    expect(NFL_2027_PENDING_PICKS.every(([, , reason, fallback]) =>
      reason && (!fallback || teams.includes(fallback)),
    )).toBe(true);
    expect(NFL_2027_LINKED_PICKS.every(({ earlierOwner, laterOwner }) =>
      teams.includes(earlierOwner) && teams.includes(laterOwner),
    )).toBe(true);
  });

  it('matches the Colts, Browns and Chargers team-published pick inventories', () => {
    const holdings = (team: string) => [...regularSlots].filter(slot =>
      (fixedOwners.get(slot) ?? slot.split(':')[1]) === team,
    ).sort();
    expect(holdings('IND')).toEqual([
      '2:IND', '3:IND', '3:SEA', '4:IND', '4:KC', '4:SF', '5:IND', '5:KC', '6:BAL', '7:IND',
    ]);
    expect(holdings('CLE')).toEqual([
      '1:CLE', '1:LA', '2:CLE', '3:CLE', '4:CLE', '4:NYG', '4:SEA', '5:CLE', '5:HOU', '7:CLE', '7:HOU',
    ]);
    expect(holdings('LAC')).toEqual([
      '1:LAC', '2:LAC', '3:LAC', '4:LAC', '5:LAC', '6:SEA', '7:LA',
    ]);
  });

  it('preserves linked rights and representative multi-trade chains', () => {
    expect(NFL_2027_LINKED_PICKS).toEqual([
      { round: 1, originalTeams: ['DAL', 'GB'], earlierOwner: 'NYJ', laterOwner: 'DAL' },
      { round: 5, originalTeams: ['CHI', 'NE'], earlierOwner: 'PHI', laterOwner: 'NE' },
      { round: 6, originalTeams: ['GB', 'PHI'], earlierOwner: 'NYJ', laterOwner: 'GB' },
    ]);
    expect(fixedOwners.get('1:IND')).toBe('NYJ');
    expect(fixedOwners.get('6:SF')).toBe('NYJ');
    expect(fixedOwners.get('7:BAL')).toBe('CAR');
    expect(fixedOwners.get('7:BUF')).toBe('KC');
    expect(fixedOwners.get('7:NE')).toBe('DAL');
    expect(fixedOwners.get('7:SF')).toBe('ARI');
  });
});
