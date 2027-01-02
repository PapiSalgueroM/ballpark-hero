import { expect, it } from 'vitest';
import type { SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { lega2016Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2016, legaCupTie, type LegaCupDraw } from '@/lib/clubManagerLegaCup2016';

const clubs = lega2016Groups.flat();
type Ledger = Record<string, [number, number]>;

// 2016/17 Lega Pro bulletins at lega-pro.com/com/1617-{number}CIT.pdf:
// 6-8, 10, 13, 14 and 20 for group assignments, venues and the Group L draw.
// 22, 23, 26, 27, 34, 37 and 48 for the bracket, hosts, results and rules.
// Other scores, match times and individual kicks from the match reports at
// https://it.wikipedia.org/w/index.php?title=Coppa_Italia_Lega_Pro_2016-2017&oldid=153999303
const groups: Ledger = {
  'Giana Erminio|Renate': [3, 0], 'Renate|Lumezzane': [0, 2], 'Lumezzane|Giana Erminio': [0, 2],
  'Parma|Piacenza': [2, 1], 'Piacenza|Pro Piacenza': [0, 0], 'Pro Piacenza|Parma': [2, 1],
  'Mantova|Santarcangelo': [0, 0], 'Venezia|Mantova': [1, 0], 'Santarcangelo|Venezia': [2, 2],
  'Lucchese|Pistoiese': [1, 2], 'Prato|Lucchese': [0, 1], 'Pistoiese|Prato': [1, 4],
  'Gubbio|Sambenedettese': [2, 1], 'Sambenedettese|Viterbese Castrense': [2, 1], 'Viterbese Castrense|Gubbio': [3, 1],
  'Monopoli|Catanzaro': [2, 0], 'Catanzaro|Virtus Francavilla': [1, 0], 'Virtus Francavilla|Monopoli': [5, 1],
  'Akragas|Siracusa': [3, 0], 'Siracusa|Catania': [1, 1], 'Catania|Akragas': [2, 0],
  'Forlì|Fano': [0, 2], 'AlbinoLeffe|Forlì': [1, 0], 'Fano|AlbinoLeffe': [1, 1],
  'Olbia|Racing Roma': [1, 0], 'Lupa Roma|Olbia': [1, 1], 'Racing Roma|Lupa Roma': [1, 2],
  'Taranto|Melfi': [2, 1], 'Melfi|Fondi': [2, 1], 'Fondi|Taranto': [2, 1],
  // Played in Pagani. Reggina remained the official host under 13/CIT.
  'Paganese|Vibonese': [0, 2], 'Reggina|Paganese': [0, 1], 'Vibonese|Reggina': [2, 2],
};
const knockouts: Ledger = {
  'Pordenone|Südtirol': [1, 1], 'Pro Piacenza|Giana Erminio': [1, 4], 'Prato|Arezzo': [0, 2],
  'Foggia|Juve Stabia': [4, 1], 'Virtus Francavilla|Lecce': [1, 1], 'Messina|Vibonese': [2, 0],
  'Giana Erminio|Alessandria': [1, 1], 'Como|Cremonese': [1, 0], 'Modena|Reggiana': [0, 3], 'Südtirol|Venezia': [0, 4],
  'Padova|Bassano': [2, 1], 'Livorno|Carrarese': [0, 0], 'Pontedera|Feralpisalò': [3, 1], 'Arezzo|Tuttocuoio': [1, 1],
  'Siena|Viterbese Castrense': [2, 0], 'Teramo|Lupa Roma': [2, 2], 'Ancona|Fano': [1, 0], 'Maceratese|Casertana': [2, 1],
  'Fidelis Andria|Foggia': [1, 1], 'Matera|Lecce': [2, 1], 'Taranto|Cosenza': [1, 1], 'Messina|Catania': [2, 0],
  'Como|Giana Erminio': [1, 0], 'Venezia|Reggiana': [0, 0], 'Carrarese|Padova': [0, 1], 'Pontedera|Tuttocuoio': [1, 3],
  'Teramo|Siena': [2, 0], 'Ancona|Maceratese': [2, 1], 'Foggia|Matera': [0, 1], 'Taranto|Messina': [1, 0],
  'Como|Venezia': [1, 1], 'Tuttocuoio|Padova': [0, 1], 'Teramo|Ancona': [1, 1], 'Taranto|Matera': [0, 1],
  'Padova|Venezia': [1, 1], 'Venezia|Padova': [3, 1], 'Matera|Ancona': [1, 0], 'Ancona|Matera': [2, 2],
  'Matera|Venezia': [1, 0], 'Venezia|Matera': [3, 1],
};
const extra: Ledger = {
  'Pordenone|Südtirol': [0, 1], 'Virtus Francavilla|Lecce': [0, 0], 'Giana Erminio|Alessandria': [2, 0],
  'Livorno|Carrarese': [0, 0], 'Arezzo|Tuttocuoio': [0, 0], 'Teramo|Lupa Roma': [2, 1],
  'Fidelis Andria|Foggia': [0, 0], 'Taranto|Cosenza': [0, 0], 'Venezia|Reggiana': [1, 1],
  'Como|Venezia': [0, 1], 'Teramo|Ancona': [0, 0],
};
// Count made kicks only. Several summary lines include the goals before
// kicks. 26/CIT explicitly records Lecce's 5-4 shootout after a 1-1 draw.
const penalties: Ledger = {
  'Virtus Francavilla|Lecce': [4, 5], 'Livorno|Carrarese': [3, 4], 'Arezzo|Tuttocuoio': [3, 4],
  'Fidelis Andria|Foggia': [3, 4], 'Taranto|Cosenza': [4, 3], 'Venezia|Reggiana': [4, 2], 'Teramo|Ancona': [2, 4],
};
const official: LegaCupDraw = {
  lots: { L: ['Taranto', 'Fondi', 'Melfi'] },
  firstHosts: [
    'Como', 'Venezia', 'Carrarese', 'Pontedera', 'Teramo', 'Ancona', 'Foggia', 'Taranto',
    'Como', 'Tuttocuoio', 'Teramo', 'Taranto', 'Padova', 'Matera', 'Matera',
  ],
};
const archive = { regulation: { ...groups, ...knockouts }, extra, penalties };
const replay: SerieBPeriod = (h, a, p) => archive[p][h + '|' + a];

it('replays all 73 cup fixtures, 11 extra-time periods, seven shootouts and both legs of the final', () => {
  const seen = { regulation: [] as string[], extra: [] as string[], penalties: [] as string[] };
  const cup = legaCup2016(clubs, 31, (home, away, period) => {
    const key = home + '|' + away;
    expect(archive[period][key], period + ' ' + key).toBeDefined();
    seen[period].push(key);
    return replay(home, away, period);
  }, official)!;
  expect(seen.regulation).toEqual(Object.keys(archive.regulation));
  expect(seen.extra).toEqual(Object.keys(extra));
  expect(seen.penalties).toEqual(Object.keys(penalties));
  expect(cup.rounds.map(r => r.ties.length)).toEqual([6, 16, 8, 4, 2, 1]);
  const games = cup.rounds.flatMap(r => r.ties.flatMap(t => t.games));
  expect(games).toHaveLength(40);
  expect(games.flatMap(g => [...g.goals, ...g.extra ?? []]).reduce((sum, n) => sum + n)).toBe(100);
  expect(games.filter(g => g.penalties)).toHaveLength(7);
  expect(games.filter(g => g.extra)).toHaveLength(11);
  expect(cup.rounds[4].ties.map(t => t.winner)).toEqual(['Venezia', 'Matera']);
  expect(cup.rounds[5].ties[0].games).toEqual([
    { home: 'Matera', away: 'Venezia', goals: [1, 0] }, { home: 'Venezia', away: 'Matera', goals: [3, 1] },
  ]);
  expect(cup).toMatchObject({ winner: 'Venezia', runnerUp: 'Matera' });
  expect(legaCup2016(clubs, 99, replay, official)).toEqual(cup);
});

it('advances each group winner by points, goal difference, goals scored or the published lot', () => {
  const cup = legaCup2016(clubs, 31, replay, official)!;
  const tables = cup.groups.map(g => g.table);
  expect(tables.map(t => t[0].club)).toEqual([
    'Giana Erminio', 'Pro Piacenza', 'Venezia', 'Prato', 'Viterbese Castrense', 'Virtus Francavilla',
    'Catania', 'Fano', 'Lupa Roma', 'Taranto', 'Vibonese',
  ]);
  expect(tables.flat().every(t => t.w + t.d + t.l === 2 && t.pts === 3 * t.w + t.d)).toBe(true);
  expect(tables.flat().reduce((n, t) => n + t.gf, 0)).toBe(80);
  expect(tables.flat().reduce((n, t) => n + t.ga, 0)).toBe(80);
  expect(tables[3].map(t => [t.pts, t.gf - t.ga])).toEqual([[3, 2], [3, 0], [3, -2]]);
  expect(tables[8].map(t => [t.pts, t.gf - t.ga, t.gf])).toEqual([[4, 1, 3], [4, 1, 2], [0, -2, 1]]);
  expect(tables[9].map(t => t.club)).toEqual(['Taranto', 'Fondi', 'Melfi']);
  expect(tables[9].every(t => t.pts === 3 && t.gf === 3 && t.ga === 3)).toBe(true);
  expect(tables[10].map(t => [t.club, t.pts])).toEqual([['Vibonese', 4], ['Paganese', 3], ['Reggina', 1]]);
  const groupNames = Object.keys(groups).map(key => key.split('|')[0]);
  expect(cup.direct).toHaveLength(27);
  expect(cup.direct.slice().sort()).toEqual(clubs.filter(c => !groupNames.includes(c)).sort());
  expect(cup.byes).toEqual(['Alessandria', 'Como', 'Cremonese', 'Modena', 'Reggiana', 'Venezia', 'Padova',
    'Bassano', 'Livorno', 'Carrarese', 'Pontedera', 'Feralpisalò', 'Tuttocuoio', 'Siena', 'Viterbese Castrense',
    'Teramo', 'Lupa Roma', 'Ancona', 'Fano', 'Maceratese', 'Casertana', 'Fidelis Andria', 'Matera', 'Taranto', 'Cosenza', 'Catania']);
});

it('settles two-leg ties on aggregate, then away goals, extra time, extra-time away goals or kicks', () => {
  const decide = (...scores: [number, number][]) => {
    const tie = legaCupTie('A', 'B', 'Final', () => scores.shift()!)!;
    expect(scores).toHaveLength(0);
    return tie;
  };
  const aggregate = decide([1, 0], [3, 1]);
  expect(aggregate.winner).toBe('A');
  expect(aggregate.awayGoals).toBeUndefined();
  expect(decide([2, 1], [1, 0])).toMatchObject({ winner: 'A', awayGoals: true });
  expect(decide([1, 0], [2, 1])).toMatchObject({ winner: 'B', awayGoals: true });
  expect(decide([2, 0], [2, 0], [2, 1])).toMatchObject({ winner: 'A', decision: 'score' });
  expect(decide([1, 1], [1, 1], [1, 1])).toMatchObject({ winner: 'B', awayGoals: true });
  expect(decide([1, 0], [1, 0], [0, 0], [5, 4])).toMatchObject({ winner: 'A', decision: 'penalties' });
  const semi = legaCupTie('A', 'B', 'Semifinal', (_h, _a, p) => p === 'extra' ? [1, 1] : [0, 0])!;
  expect(semi).toMatchObject({ winner: 'B', awayGoals: true });
  expect(semi.games[0].extra).toBeUndefined();
  const single = legaCupTie('A', 'B', 'Quarterfinal', (_h, _a, p) => p === 'penalties' ? [4, 2] : [1, 1])!;
  expect(single).toMatchObject({ winner: 'A', decision: 'penalties' });
  expect(single.awayGoals).toBeUndefined();
});

const drawn: SerieBPeriod = (_h, _a, period) => period === 'penalties' ? [4, 3] : [0, 0];

it('replaces missing registrations once, preserves the Roman clubs and replays draws independently of field order', () => {
  const replacements = ['Como', 'Lecce', 'Parma', 'Giana Erminio', 'Pordenone', 'Fano'];
  const field = clubs.map(c => c === 'Racing Roma' ? 'Lupa Castelli Romani'
    : replacements.includes(c) ? 'New ' + c : c);
  const cup = legaCup2016(field, 19, drawn)!;
  expect(legaCup2016(field.slice().reverse(), 19, drawn)).toEqual(cup);
  const entrants = [...cup.direct, ...cup.groups.flatMap(g => g.table.map(t => t.club))];
  expect(entrants.sort()).toEqual(field.slice().sort());
  expect(Object.keys(cup.groups[8].results)).toEqual(['Olbia|Lupa Castelli Romani', 'Lupa Roma|Olbia', 'Lupa Castelli Romani|Lupa Roma']);
  const first = cup.rounds[0].ties.map(t => t.games[0]);
  expect(first[1].home).toBe(cup.groups[1].table[0].club);
  expect(first[1].away).toBe(cup.groups[0].table[0].club);
  expect(cup.rounds[1].ties[0].games[0].home).toBe(cup.rounds[0].ties[1].winner);
  const names = (seed: number) => legaCup2016(field, seed, drawn)!.groups.map(g => g.table[0].club);
  expect(names(20)).not.toEqual(names(19));
  expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => names(seed)[9])).size).toBeGreaterThan(1);
});

it('rejects invalid entries, unearned lotteries, wrong hosts and corrupted scores', () => {
  const badFields = [clubs.slice(1), [...clubs, 'Spare'], ...['', ' Bad', 'A|B', clubs[1], 'Lupa Castelli Romani']
    .map(bad => [bad, ...clubs.slice(1)])];
  for (const field of badFields) expect(legaCup2016(field, 1, drawn)).toBeNull();
  for (const seed of [-1, Infinity, 1.5, 0x100000000]) expect(legaCup2016(clubs, seed, drawn)).toBeNull();
  const run = (draw: LegaCupDraw) => legaCup2016(clubs, 31, replay, draw);
  expect(run({ ...official, lots: { A: ['Renate', 'Lumezzane', 'Giana Erminio'], ...official.lots } })).toBeNull();
  expect(run({ ...official, lots: { L: ['Taranto', 'Fondi', 'Fondi'] } })).toBeNull();
  expect(run({ ...official, firstHosts: official.firstHosts.slice(1) })).toBeNull();
  expect(run({ ...official, firstHosts: ['Lecce', ...official.firstHosts.slice(1)] })).toBeNull();
  expect(legaCup2016(clubs, 0, () => [-1, 2])).toBeNull();
  expect(legaCup2016(clubs, 0, () => [0, 0])).toBeNull();
  expect(legaCupTie('A', 'B', 'Final', () => [NaN, 0])).toBeNull();
  expect(legaCupTie('A', 'B', 'First round', (_h, _a, p) => p === 'extra' ? [0.5, 1] : [1, 1])).toBeNull();
});
