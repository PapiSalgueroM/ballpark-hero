import { describe, expect, it } from 'vitest';
import { findTrades, finderRosterNeeds, type FinderFilters } from './tradeFinder';

const player = (id: string, pos: string, ovr: number, salary: number) =>
  ({ id, name: id, pos, ovr, salary, age: 24 });

function search(options: Parameters<typeof findTrades>[6]) {
  const teams = {
    mine: { players: [player('outgoing', 'F', 80, 10)], picks: [1] },
    other: {
      players: [
        player('highest', 'F', 90, 10),
        player('expensive', 'G', 89, 11),
        player('needs-pick', 'G', 88, 9),
        player('best-legal', 'G', 82, 8),
        player('backup', 'G', 81, 8),
      ],
      picks: [],
    },
  };
  return findTrades(
    teams, 'mine', 'outgoing', 100,
    (_my, _other, _outgoing, incoming, sweeten) => incoming === 'needs-pick' && !sweeten ? 'rejected' : 'accepted',
    p => p.ovr,
    options,
  );
}

describe('Trade Finder search', () => {
  it('selects a matching alternative from the same club before ranking', () => {
    expect(search({}).map(o => o.playerId)).toEqual(['highest']);
    expect(search({ filters: { position: 'G' } }).map(o => o.playerId)).toEqual(['expensive']);
    expect(search({ filters: { position: 'G', noSalaryIncrease: true } }).map(o => o.playerId)).toEqual(['best-legal']);
  });

  it('keeps a pick even when the accepted sweetener would rank higher', () => {
    const filters = { position: 'G', noSalaryIncrease: true };
    expect(search({ filters, pickPenalty: 0 })[0]).toMatchObject({ playerId: 'needs-pick', sweeten: true });
    expect(search({ filters: { ...filters, keepPicks: true }, pickPenalty: 0 })[0])
      .toMatchObject({ playerId: 'best-legal', sweeten: false });
  });

  it('considers a club’s next legal candidate before applying the result limit', () => {
    expect(search({ maxOffers: 1, isEligible: (_teamId, playerId) => playerId === 'backup' })
      .map(o => o.playerId)).toEqual(['backup']);
  });
});

it('uses the chosen ranking within each club and across the league', () => {
  const younger = { ...player('young', 'G', 83, 5), age: 20 };
  const wing = { ...player('wing', 'F', 86, 7), age: 27 };
  const center = { ...player('center', 'C', 88, 9), age: 26 };
  const teams = {
    mine: { players: [player('send', 'G', 85, 10), player('guard-one', 'G', 81, 1), player('guard-two', 'G', 80, 1), player('starter', 'C', 94, 10)], picks: [2] },
    clubA: { players: [wing, center], picks: [] },
    clubB: { players: [younger], picks: [] },
  };
  const snapshot = JSON.stringify(teams);
  const depthSlots = { G: 2, F: 1, C: 1 };
  const find = (filters: FinderFilters) => findTrades(teams, 'mine', 'send', 100, (my, their, a, b) => {
    const outgoing = my.players.find(p => p.id === a)!;
    const incoming = their.players.find(p => p.id === b)!;
    my.players = [...my.players.filter(p => p.id !== a), incoming];
    their.players = [...their.players.filter(p => p.id !== b), outgoing];
    return 'accepted';
  }, p => p.ovr, { filters, depthSlots });

  expect(find({ sort: 'value' }).map(o => o.playerId)).toEqual(['center', 'young']);
  expect(find({ sort: 'role' }).map(o => o.playerId)).toEqual(['wing', 'young']);
  expect(find({ sort: 'fit' })[0]).toMatchObject({ playerId: 'wing', role: 'Core', depth: [
    { position: 'F', before: [], after: [86], slots: 1 },
    { position: 'G', before: [85, 81], after: [81, 80], slots: 2 },
  ] });
  expect(find({ sort: 'upside' }).map(o => o.playerId)).toEqual(['young', 'center']);
  expect(find({ maxSalary: 7, maxAge: 23, minRating: 83 }).map(o => o.playerId)).toEqual(['young']);
  expect(find({ maxSalary: 7, maxAge: 23, minRating: 84 })).toEqual([]);
  expect(finderRosterNeeds(teams.mine.players, ['C', 'F', 'G'], depthSlots).map(n => n.position)).toEqual(['F', 'G', 'C']);
  expect(JSON.stringify(teams)).toBe(snapshot);
});
