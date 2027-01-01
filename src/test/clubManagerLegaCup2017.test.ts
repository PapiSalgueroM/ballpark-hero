import { expect, it } from 'vitest';
import type { SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { lega2017Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2017, type LegaCupDraw2017 } from '@/lib/clubManagerLegaCup2017';

const field = lega2017Groups.flat();
const drawn: SerieBPeriod = (_h, _a, period) => period === 'penalties' ? [4, 3] : [0, 0];
const homeWins: SerieBPeriod = () => [1, 0];

it('keeps all 57 registrations and lets Modena win the cup in a different career', () => {
  const play: SerieBPeriod = (home, away, period) => home === 'Modena' ? [2, 0] : away === 'Modena' ? [0, 2] : drawn(home, away, period);
  const cup = legaCup2017(field, 42, play)!;
  const { groups, direct, rounds, byes } = cup;
  expect(groups).toHaveLength(10);
  expect(groups.every(g => g.table.length === 3 && g.table.every(t => t.w + t.d + t.l === 2))).toBe(true);
  expect(direct).toHaveLength(27);
  expect([...direct, ...groups.flatMap(g => g.table.map(t => t.club))].sort()).toEqual([...field].sort());
  expect(groups[3].table[0]).toMatchObject({ club: 'Modena', pts: 6 });
  expect(rounds[0].ties[3].games[0]).toMatchObject({ home: 'Pisa', away: 'Modena' });
  expect(rounds[1].ties[4].games[0]).toMatchObject({ home: 'Modena', away: 'Lucchese' });
  expect(rounds.map(r => r.ties.length)).toEqual([5, 16, 8, 4, 2, 1]);
  const games = rounds.flatMap(r => r.ties.flatMap(t => t.games));
  expect(games).toHaveLength(39);
  expect(games.filter(g => g.home === 'Modena' || g.away === 'Modena')).toHaveLength(8);
  expect(cup.winner).toBe('Modena');
  expect(cup.runnerUp).not.toBe(cup.winner);
  expect(rounds.flatMap(r => r.ties).every(t => !t.awarded)).toBe(true);
  const entrants = (index: number) => rounds[index].ties.flatMap(({ games: [g] }) => [g.home, g.away]);
  expect(byes).toHaveLength(27);
  expect([...entrants(0), ...byes].sort()).toEqual([...direct, ...groups.map(g => g.table[0].club)].sort());
  for (let i = 1; i < rounds.length; i++) {
    const previous = rounds[i - 1].ties.map(t => t.winner);
    expect(entrants(i).sort()).toEqual([...(i === 1 ? byes : []), ...previous].sort());
  }
});

it('uses the two venue changes in L and resolves a tie on goals scored before drawing lots', () => {
  // Catania's 3-2 opener put Sicula Leonzio in the second game.
  const play: SerieBPeriod = (home, away, period) => home === 'Catania' && away === 'Sicula Leonzio' ? [3, 2]
    : home === 'Cuneo' ? [1, 2]
    : home === 'Carrarese' && away === 'Cuneo' ? [3, 2] : drawn(home, away, period);
  const cup = legaCup2017(field, 12, play)!;
  expect(Object.keys(cup.groups[9].results)).toEqual(['Catania|Sicula Leonzio', 'Akragas|Sicula Leonzio', 'Catania|Akragas']);
  expect(cup.groups[0].table.map(t => [t.club, t.pts, t.gf - t.ga, t.gf])).toEqual([
    ['Carrarese', 4, 1, 3], ['Monza', 4, 1, 2], ['Cuneo', 0, -2, 3],
  ]);
  expect(cup.rounds[0].ties[1].games[0].away).toBe('Carrarese');
  const another = legaCup2017(field, 13, play)!;
  expect(another.groups[0]).toEqual(cup.groups[0]);
  expect(another.groups.slice(1).map(g => g.table[0].club)).not.toEqual(cup.groups.slice(1).map(g => g.table[0].club));
});

it('rests the opening winner or the away side after a draw, including reversed venues in L', () => {
  for (const [h, a] of [[2, 1], [1, 1], [1, 2]]) {
    const calls: string[] = [];
    const cup = legaCup2017(field, 8, (home, away, period) => {
      if (calls.length >= 30) return drawn(home, away, period);
      calls.push(home + '|' + away);
      return [h, a];
    })!;
    expect(calls).toEqual(cup.groups.flatMap(g => Object.keys(g.results)));
    for (const group of cup.groups) {
      const [first, second, third] = Object.keys(group.results).map(pair => pair.split('|'));
      const resting = first[h > a ? 0 : 1];
      expect(second).not.toContain(resting);
      expect(third).toContain(resting);
      expect(new Set([first, second, third].map(pair => pair.sort().join('|'))).size).toBe(3);
    }
  }
});

it('separates matching records on away goals before using the lottery seed', () => {
  for (const seed of [0, 1, 12, 13, 0xffffffff]) {
    const cup = legaCup2017(field, seed, (home, away, period) => home === 'Cuneo' && away === 'Monza' ? [0, 1]
      : home === 'Carrarese' && away === 'Cuneo' ? [1, 0] : drawn(home, away, period))!;
    expect(cup.groups[0].table.slice(0, 2).map(t => [t.club, t.pts, t.gf, t.ga])).toEqual([
      ['Monza', 4, 1, 0], ['Carrarese', 4, 1, 0],
    ]);
    expect(cup.rounds[0].ties[1].games[0].away).toBe('Monza');
  }
});

it('places replacement entrants exactly once and keeps career names stable across the draw', () => {
  const names = new Map([
    ['Bassano', 'Bassano Virtus'], ['Fondi', 'Racing Fondi'], ['Viterbese Castrense', 'Viterbese'], ['Siena', 'Robur Siena'],
    ['Modena', 'Parma'], ['Lecce', 'Como'], ['Pisa', 'SPAL'], ['Monza', 'Lupa Roma'], ['Reggiana', 'Racing Roma'],
  ]);
  const entrants = field.map(c => names.get(c) ?? c);
  const cup = legaCup2017(entrants, 99, drawn)!;
  expect(legaCup2017([...entrants].reverse(), 99, drawn)).toEqual(cup);
  expect([...cup.direct, ...cup.groups.flatMap(g => g.table.map(t => t.club))].sort()).toEqual([...entrants].sort());
  expect(cup.direct).toContain('Bassano Virtus');
  expect(cup.groups[4].results['Robur Siena|Gavorrano']).toEqual([0, 0]);
  expect(cup.groups[5].results['Viterbese|Olbia']).toEqual([0, 0]);
  expect(cup.groups[6].results['Teramo|Racing Fondi']).toEqual([0, 0]);
  const allNew = entrants.map((_, i) => 'Club ' + i);
  const rebuilt = legaCup2017(allNew, 0xffffffff, homeWins)!;
  expect([...rebuilt.direct, ...rebuilt.groups.flatMap(g => g.table.map(t => t.club))].sort()).toEqual(allNew.sort());
});

it('simulates two legs with the prior cup rule and never applies away goals to one game', () => {
  const cup = legaCup2017(field, 0, (_h, _a, p) => p === 'regulation' ? [1, 0] : [1, 1])!;
  expect(cup.rounds.slice(0, 4).flatMap(r => r.ties).every(t =>
    !t.awayGoals && t.games.length === 1 && !t.games[0].extra && t.winner === t.games[0].home)).toBe(true);
  for (const tie of cup.rounds.slice(4).flatMap(r => r.ties)) {
    const [first, last] = tie.games;
    expect(first).toEqual({ home: last.away, away: last.home, goals: [1, 0] });
    expect(last.extra).toEqual([1, 1]);
    expect(last.penalties).toBeUndefined();
    expect(tie.awayGoals).toBe(true);
    expect(tie.winner).toBe(last.away);
  }
});

it('accepts only real participants as hosts and full dead heats for archive lots', () => {
  const result = legaCup2017(field, 1, drawn)!;
  const firstHosts = result.rounds.slice(2).flatMap(r => r.ties.map(t => t.games[0].home));
  const group = result.groups[0].table.map(t => t.club);
  const draw: LegaCupDraw2017 = { firstHosts, lots: { A: group } };
  const run = (d: LegaCupDraw2017) => legaCup2017(field, 1, drawn, d);
  expect(run(draw)).toEqual(result);
  expect(run({ ...draw, firstHosts: firstHosts.slice(1) })).toBeNull();
  expect(run({ ...draw, firstHosts: ['Modena', ...firstHosts.slice(1)] })).toBeNull();
  expect(run({ ...draw, lots: { M: group } })).toBeNull();
  expect(run({ ...draw, lots: { A: [group[0], group[1], group[1]] } })).toBeNull();
  expect(run({ ...draw, awarded: true })).toBeNull();
  expect(legaCup2017(field, 1, (h, a, period) => h === 'Monza' ? [2, 0] : drawn(h, a, period), draw)).toBeNull();
});

it('rejects missing, duplicate and malformed registrations, seeds and scores', () => {
  for (const bad of ['', ' Empty', 'A|B', field[1], 'Racing Fondi', 'Bassano Virtus', 'Robur Siena', 'Viterbese']) {
    expect(legaCup2017([bad, ...field.slice(1)], 1, drawn)).toBeNull();
  }
  expect(legaCup2017(['Lupa Castelli Romani', 'Racing Roma', ...field.slice(2)], 1, drawn)).toBeNull();
  expect(legaCup2017(field.slice(1), 1, drawn)).toBeNull();
  expect(legaCup2017([...field, 'Spare'], 1, drawn)).toBeNull();
  for (const seed of [-1, Infinity, 1.5, 0x100000000]) expect(legaCup2017(field, seed, drawn)).toBeNull();
  for (const bad of [[-1, 2], [0.5, 0], [NaN, 1], [Number.MAX_SAFE_INTEGER, 1]] as [number, number][]) {
    expect(legaCup2017(field, 1, () => bad)).toBeNull();
  }
  expect(legaCup2017(field, 1, () => [0, 0])).toBeNull();
  expect(legaCup2017(field, 1, (_h, _a, p) => p === 'extra' ? [1, -1] : [0, 0])).toBeNull();
});
