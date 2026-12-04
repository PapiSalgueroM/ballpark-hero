import { describe, expect, it } from 'vitest';
import { findTrades } from './tradeFinder';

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
