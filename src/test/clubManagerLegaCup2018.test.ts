import { expect, it } from 'vitest';
import type { SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { juventusReserve, lega2018Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2018, type LegaCup2018, type LegaCupDraw2018 } from '@/lib/clubManagerLegaCup2018';

const field = lega2018Groups.flat();
const drawn: SerieBPeriod = (_h, _a, period) => period === 'penalties' ? [4, 3] : [0, 0];
const entrants = (cup: LegaCup2018) => [...cup.direct, ...cup.groups.flatMap(g => g.table.map(row => row.club))].sort();
const hosts = (cup: LegaCup2018) => cup.rounds.slice(2).flatMap(r => r.ties.map(t => t.games[0].home));

it('keeps all 59 registrations and allows Matera to win without imposing the historical award', () => {
  const cup = legaCup2018(field, 0, (home, away, period) => home === 'Matera' ? [2, 0]
    : away === 'Matera' ? [0, 2] : drawn(home, away, period))!;
  expect(cup.groups.map(g => g.table.length)).toEqual([3, 2, 2, 2, 3, 3, 2, 3, 3, 3, 3]);
  expect(entrants(cup)).toEqual([...field].sort());
  expect(cup.groups[9].results['Matera|Potenza']).toEqual([2, 0]);
  expect(cup.groups.every(g => !g.awarded && g.table.every(t => t.w + t.d + t.l === 2))).toBe(true);
  expect(cup.direct).toHaveLength(30);
  expect(cup.direct).not.toContain(juventusReserve);
  expect(cup.byes).toHaveLength(23);
  expect(cup.rounds.map(r => r.ties.length)).toEqual([9, 16, 8, 4, 2, 1]);
  const [opening, main] = cup.rounds;
  const early = opening.ties.flatMap(t => [t.games[0].home, t.games[0].away]);
  expect([...early, ...cup.byes].sort()).toEqual([...cup.direct, ...cup.groups.map(g => g.table[0].club)].sort());
  expect(main.ties.flatMap(t => [t.games[0].home, t.games[0].away]).sort())
    .toEqual([...cup.byes, ...opening.ties.map(t => t.winner)].sort());
  expect(cup.winner).toBe('Matera');
  expect(cup.runnerUp).not.toBe(cup.winner);
});

it('rests the opening winner or the travelling team after a draw, with one home game each', () => {
  for (const first of [[1, 0], [0, 1], [0, 0]] as [number, number][]) {
    const group = legaCup2018(field, 9, (h, a, p) => h === 'Cuneo' && a === 'Albissola' ? first : drawn(h, a, p))!.groups[0];
    const later = ['Albissola|Juventus U23', 'Juventus U23|Cuneo'];
    expect(Object.keys(group.results)).toEqual(['Cuneo|Albissola', ...(first[0] > first[1] ? later : later.reverse())]);
  }
});

it('ranks triples by points, difference, goals, away goals, then a lot limited to the tied leaders', () => {
  function run(first: [number, number], second: [number, number], third: [number, number], archive?: LegaCupDraw2018) {
    const scores = [first, second, third];
    return legaCup2018(field, 1, (h, a, p) => scores.shift() ?? drawn(h, a, p), archive);
  }
  const order = (cup: LegaCup2018) => cup.groups[0].table.map(t => t.club);
  expect(order(run([2, 1], [4, 2], [1, 0])!)).toEqual(['Albissola', 'Cuneo', juventusReserve]);
  expect(order(run([1, 0], [2, 1], [3, 2])!)).toEqual([juventusReserve, 'Cuneo', 'Albissola']);
  const away = run([0, 0], [0, 1], [1, 0])!;
  expect(away.groups[0].awayGoals).toBe(true);
  expect(order(away)[0]).toBe('Cuneo');
  const level = run([1, 1], [0, 1], [1, 0])!;
  const reversed = order(level).slice(0, 2).reverse();
  const archive = { firstHosts: hosts(level), lots: { A: reversed } };
  // Both contenders lose to Alessandria in this shootout, retaining the draw.
  expect(order(run([1, 1], [0, 1], [1, 0], archive)!)).toEqual([...reversed, juventusReserve]);
  expect(run([0, 0], [0, 1], [1, 0], archive)).toBeNull();
  expect(run([1, 1], [0, 1], [1, 0], { ...archive, lots: { A: [reversed[0], reversed[0]] } })).toBeNull();
});

it('compares points, goals and away goals in pairs before taking kicks directly in return-leg order', () => {
  const pairs: Record<string, [number, number]> = {
    'Pro Patria|Gozzano': [2, 2], 'Gozzano|Pro Patria': [1, 1],
    'Pro Piacenza|Virtus Verona': [4, 1], 'Virtus Verona|Pro Piacenza': [1, 0],
    'Arezzo|Lucchese': [1, 1], 'Lucchese|Arezzo': [1, 1],
  };
  const calls: string[] = [];
  const cup = legaCup2018(field, 33, (h, a, p) => {
    const match = h + '|' + a;
    calls.push(match + '|' + p);
    if (p === 'penalties' && match === 'Lucchese|Arezzo') return [3, 1];
    if (p === 'penalties' && match === 'Arzachena|Olbia') return [2, 4];
    return p === 'regulation' && pairs[match] ? pairs[match] : drawn(h, a, p);
  })!;
  const [, b, c, d, , , g] = cup.groups;
  expect(b.table[0].club).toBe('Gozzano');
  expect(b.awayGoals).toBe(true);
  expect(c.table[0].club).toBe('Pro Piacenza');
  expect(c.awayGoals).toBeUndefined();
  expect(d.table[0]).toEqual({ club: 'Lucchese', w: 0, d: 2, l: 0, pts: 2, gf: 2, ga: 2 });
  expect(d.penalties).toEqual([3, 1]);
  expect(g.table[0].club).toBe('Olbia');
  expect(g.penalties).toEqual([2, 4]);
  expect(calls.slice(0, 31).filter(c => !c.endsWith('|regulation'))).toEqual([
    'Lucchese|Arezzo|penalties', 'Arzachena|Olbia|penalties',
  ]);
});

it('plays 72 games and keeps the knockout extra periods separate from group shootouts', () => {
  const count = { regulation: 0, extra: 0, penalties: 0 };
  const cup = legaCup2018(field, 7, (h, a, p) => { count[p]++; return drawn(h, a, p); })!;
  expect(count).toEqual({ regulation: 72, extra: 40, penalties: 44 });
  for (const tie of cup.rounds.flatMap(r => r.ties)) {
    const last = tie.games.at(-1)!;
    expect(last.extra).toEqual([0, 0]);
    expect(last.penalties).toEqual([4, 3]);
    expect(tie.winner).toBe(last.home);
    if (tie.games.length === 2) expect(tie.games[0]).toEqual({ home: last.away, away: last.home, goals: [0, 0] });
  }
  const level = legaCup2018(field, 15, (_h, _a, p) => p === 'regulation' ? [1, 0] : p === 'extra' ? [1, 1] : [4, 3])!;
  for (const tie of level.rounds.slice(4).flatMap(r => r.ties)) {
    expect(tie.games[1].extra).toEqual([1, 1]);
    expect(tie.awayGoals).toBe(true);
    expect(tie.games[1].penalties).toBeUndefined();
    expect(tie.winner).toBe(tie.games[1].away);
  }
});

it('keeps both Vicenza and Bassano alive in a divergent draw and the reserve in group A', () => {
  const changed = field.map(c => c === 'Albissola' ? 'Bassano' : c === 'Virtus Verona' ? 'Virtusvecomp Verona' : c);
  const cup = legaCup2018(changed, 42, drawn)!;
  expect(entrants(cup)).toEqual([...changed].sort());
  expect(cup.groups[0].results['Cuneo|Bassano']).toEqual([0, 0]);
  expect(cup.groups[2].results['Virtusvecomp Verona|Pro Piacenza']).toEqual([0, 0]);
  expect(cup.rounds[0].ties[8].games[0].home).toBe('Vicenza');
  const alone = field.map(c => c === 'Vicenza' ? 'Bassano' : c);
  expect(legaCup2018(alone, 42, drawn)!.rounds[0].ties[8].games[0].home).toBe('Bassano');
  const newClubs = field.map((c, i) => c === juventusReserve ? c : 'Team ' + i);
  const other = legaCup2018(newClubs, 0xffffffff, drawn)!;
  expect(other.groups[0].table.map(row => row.club)).toContain(juventusReserve);
  expect(entrants(other)).toEqual([...newClubs].sort());
  expect(legaCup2018([...newClubs].reverse(), 0xffffffff, drawn)).toEqual(other);
});

it('only annotates an already supplied award and validates actual participants for lots and host draws', () => {
  const play: SerieBPeriod = (h, a, p) => h === 'Matera' && a === 'Potenza' ? [0, 3] : drawn(h, a, p);
  const cup = legaCup2018(field, 7, play)!;
  const archive: LegaCupDraw2018 = { lots: {}, firstHosts: hosts(cup), awarded: true };
  const run = (draw: LegaCupDraw2018) => legaCup2018(field, 7, play, draw);
  expect(cup.groups[9].awarded).toBeUndefined();
  expect(run(archive)!.groups[9].awarded).toBe('Matera|Potenza');
  expect(legaCup2018(field, 7, drawn, archive)).toBeNull();
  expect(run({ ...archive, firstHosts: archive.firstHosts.slice(1) })).toBeNull();
  expect(run({ ...archive, firstHosts: ['Invalid', ...archive.firstHosts.slice(1)] })).toBeNull();
  expect(run({ ...archive, lots: { B: ['Gozzano', 'Pro Patria'] } })).toBeNull();
  expect(run({ ...archive, lots: { J: [] } })).toBeNull();
});

it('rejects incomplete, duplicated and invalid entries, scores, seeds and unresolved kicks', () => {
  for (const alias of ['', ' Space', 'A|B', 'Virtusvecomp Verona', 'Robur Siena', 'Viterbese', field[1]]) {
    expect(legaCup2018([alias, ...field.slice(1)], 2, drawn)).toBeNull();
  }
  expect(legaCup2018(['Bassano', 'L.R. Vicenza', ...field.slice(2)], 2, drawn)).toBeNull();
  expect(legaCup2018(field.slice(1), 1, drawn)).toBeNull();
  expect(legaCup2018([...field, 'Spare'], 1, drawn)).toBeNull();
  for (const seed of [-1, 1.25, NaN, 0x100000000]) expect(legaCup2018(field, seed, drawn)).toBeNull();
  for (const bad of [[-1, 0], [2.5, 2], [NaN, 1], [Number.MAX_SAFE_INTEGER, 1]] as [number, number][]) {
    expect(legaCup2018(field, 1, () => bad)).toBeNull();
  }
  expect(legaCup2018(field, 1, () => [0, 0])).toBeNull();
  expect(legaCup2018(field, 1, (h, a, p) => p === 'extra' ? [1, -1] : drawn(h, a, p))).toBeNull();
});
