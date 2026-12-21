import { describe, expect, it } from 'vitest';
import { findTrades, lineupImpact, type FinderOffer } from './tradeFinder';
import { rankedDeals, searchTargets, targetDeals } from './tradeTargets';

const player = (name: string, ovr: number, age = 26, salary = 3) => ({ id: name, name, pos: 'C', age, ovr, salary, years: 2 });
const teams = {
  here: { players: [player('A', 90), player('B', 77), player('C', 55)], picks: [1, 3] },
  away: { players: [player('Star', 99), player('Matías Díaz', 85, 21, 5)], picks: [] },
  third: { players: [player('Phil', 91)], picks: [] },
};
const target = { teamId: 'away', playerId: 'Matías Díaz' };
const quote = (id: string, wanted = target) => findTrades(teams, 'here', id, 100, (mine, theirs, out, incoming, pick) => {
  if (out === 'C' || (out === 'B' && !pick)) return 'rejected';
  mine.players = [...mine.players.filter(p => p.id !== out), theirs.players.find(p => p.id === incoming)!];
  return 'accepted';
}, p => p.ovr, { target: wanted, depthSlots: { C: 1 } });

describe('Target search', () => {
  it('uses club, accent-insensitive name, multiple tokens, position and list order without changing a roster', () => {
    const rows = teams.away.players.map(p => ({ player: p, teamId: 'away' }));
    const label = () => 'Montréal';
    expect(searchTargets(rows, label, 'montreal matias di', 'away', 'C', 'rating')).toEqual([rows[1]]);
    expect(searchTargets(rows, label, '', 'third', '', 'age')).toEqual([]);
    expect(searchTargets(rows, label, '', '', 'G', 'age')).toEqual([]);
    expect(searchTargets(rows, label, '', '', '', 'age')[0]).toBe(rows[1]);
    expect(searchTargets(rows, label, '', '', '', 'salary')[0]).toBe(rows[0]);
    expect(rows[0].player.name).toBe('Star');
  });

  it('quotes only the specified player, including a pick only when necessary', () => {
    const snapshot = JSON.stringify(teams);
    const deals = targetDeals(teams.here.players, target, quote);
    expect(deals.map(d => [d.outgoing.id, d.offer.playerId, d.offer.pickRound])).toEqual([
      ['A', target.playerId, undefined], ['B', target.playerId, 3],
    ]);
    expect(rankedDeals(deals, 'lineup', true, false)).toEqual([deals[0]]);
    expect(rankedDeals(deals, 'lineup', false, false)[0]).toBe(deals[1]);
    expect(lineupImpact(deals[0].offer)).toBe(-5);
    expect(JSON.stringify(teams)).toBe(snapshot);
  });

  it('keeps selection tied to both ids, including missing targets and stale club assignments', () => {
    expect(quote('A', { ...target, teamId: 'third' })).toEqual([]);
    expect(quote('A', { ...target, teamId: 'here' })).toEqual([]);
    expect(quote('A', { ...target, playerId: 'gone' })).toEqual([]);
    expect(targetDeals(teams.here.players, target, () => quote('A', { ...target, playerId: 'Star' }))).toEqual([]);
  });

  it('compares projected room and protects filled slots even when another position improves', () => {
    const deals = targetDeals(teams.here.players, target, quote);
    const offer = (room: number): FinderOffer['finances'] => {
      const side = { before: { payroll: 90, room: 10 }, after: { payroll: 100 - room, room } };
      return { mine: side, partner: side };
    };
    deals[0].offer.finances = offer(20);
    deals[1].offer.finances = offer(3);
    deals[0].offer.depth = [{ position: 'F', slots: 1, before: [60], after: [] },
      { position: 'C', slots: 1, before: [], after: [85] }];
    expect(rankedDeals(deals, 'room', false, false)[0]).toBe(deals[0]);
    expect(rankedDeals(deals, 'room', false, true)).toEqual([deals[1]]);
    expect(rankedDeals(deals, 'lineup', true, true)).toEqual([]);
  });
});
