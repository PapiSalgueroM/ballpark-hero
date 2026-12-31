import { expect, it, vi } from 'vitest';
import { germanTableOrder, type GermanScores } from '@/lib/clubManagerGermanPlaces';
import { germanRace, germanExchange, historicGermanRules } from '@/lib/clubManagerGermanMovement';
import { germanDivisionAt } from '@/lib/clubManagerGermanDivision';
import { recordPromotionResult } from '@/lib/clubManagerChampionshipPlayoffs';
import type { SettleableTie } from '@/lib/worldCompetition';

const row = (club: string) => ({ club, pts: 60, gf: 56, ga: 42 });
const rows = ['Alpha', 'Bravo', 'Charlie'].map(row);
const standings = (pairs: GermanScores) => germanTableOrder(rows, pairs).table.map(t => t.club);

it('checks both meetings and limits the comparison to the clubs still level after overall goals', () => {
  const results: GermanScores = { 'Alpha|Bravo': [1, 2], 'Bravo|Alpha': [0, 0] };
  expect(germanTableOrder(rows, results).tied.has(1)).toBe(true);
  const extra = { ...row('Charlie'), gf: 53, ga: 39 };
  const group = [rows[0], rows[1], extra];
  expect(germanTableOrder(group, results).table.map(t => t.club)).toEqual(['Bravo', 'Alpha', 'Charlie']);
  const three: GermanScores = { ...results, 'Alpha|Charlie': [2, 0], 'Charlie|Alpha': [0, 1],
    'Bravo|Charlie': [0, 4], 'Charlie|Bravo': [1, 1] };
  expect(standings(three)).toEqual(['Alpha', 'Charlie', 'Bravo']);
  expect(germanTableOrder(group, { 'Alpha|Bravo': [0, 1] }).tied.has(1)).toBe(true);
});

it('goes to head-to-head away goals then to all away goals after the season', () => {
  const group = [rows[0], rows[1], { ...row('Charlie'), pts: 30 }];
  const both: GermanScores = { 'Alpha|Bravo': [2, 1], 'Bravo|Alpha': [1, 0] };
  expect(germanTableOrder(group, both).table[0].club).toBe('Bravo');
  const complete: GermanScores = { ...both, 'Alpha|Bravo': [1, 0],
    'Alpha|Charlie': [0, 0], 'Charlie|Alpha': [1, 1], 'Bravo|Charlie': [1, 0], 'Charlie|Bravo': [0, 3] };
  expect(germanTableOrder(group, complete).table[0].club).toBe('Bravo');
  const { ['Charlie|Bravo']: removed, ...missing } = complete;
  expect(removed).toEqual([0, 3]);
  expect(germanTableOrder(group, missing, { boundaries: [1], key: 'saved' }).tied.has(1)).toBe(true);
});

it('uses a neutral decider only when an exact tie crosses a division boundary', () => {
  const sides = rows.slice(0, 2);
  const deadHeat: GermanScores = { 'Alpha|Bravo': [0, 0], 'Bravo|Alpha': [0, 0] };
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('unseeded'); });
  try {
    const winners = new Set();
    for (let seed = 0; seed < 40; seed++) {
      const options = { key: 'German|' + seed, boundaries: [1] };
      const played = germanTableOrder(sides, deadHeat, options);
      expect(played.tied.size).toBe(0);
      expect(germanTableOrder([...sides].reverse(), deadHeat, options)).toEqual(played);
      expect(played.deciders).toHaveLength(1);
      expect(played.deciders[0].winner).toBe(played.table[0].club);
      winners.add(played.deciders[0].winner);
    }
    expect(winners.size).toBe(2);
    expect(germanTableOrder(sides, deadHeat, { key: 'German', boundaries: [2] }).deciders).toEqual([]);
    expect(random).not.toHaveBeenCalled();
  } finally { random.mockRestore(); }
});

function division(tag: string, seed: number) {
  const { reports, table } = germanDivisionAt(2015, seed, 34)!;
  const scores: GermanScores = {};
  for (const game of reports.flat()) scores[tag + game.home + '|' + tag + game.away] = [game.hg, game.ag];
  const raw = table.map(t => ({ ...t, club: tag + t.club }));
  return { results: scores, clubs: raw.map(t => t.club).sort(), table: raw };
}
const first = division('A.', 0);
const second = division('B.', 1);
const race = (year: number) => germanRace(year, 1, first, second)!;

it('moves three clubs until summer 2008, then reserves the last place for a playoff', () => {
  for (const y of [2005, 2006, 2007]) {
    const before = race(y);
    expect(before.tie).toBeNull();
    expect(germanExchange(before)?.up).toHaveLength(3);
    expect(germanExchange(before)?.down).toHaveLength(3);
  }
  for (const y of [2008, 2010, 2015, 2020, 2021, 2030]) {
    expect(race(y).up).toHaveLength(2);
    expect(race(y).tie).toEqual({ home: first.table[15].club, away: second.table[2].club });
    expect(germanExchange(race(y))).toBeNull();
    expect(historicGermanRules(y).awayGoals).toBe(y < 2021);
  }
});

it('keeps the original legs across a reload and applies the correct away-goals season', () => {
  const former = race(2020);
  const now = race(2021);
  const { home, away } = former.tie!;
  const game: SettleableTie = { home, away, homeGoals: null, awayGoals: null, winner: null };
  recordPromotionResult(game, 1, home, 2, 1, false, false, false);
  expect(germanExchange(former, game)).toBeNull();
  const played: SettleableTie = JSON.parse(JSON.stringify(game));
  recordPromotionResult(played, 2, home, 0, 1, false, false, false);
  const moved = germanExchange(former, played)!;
  expect(moved.down).toContain(home);
  expect(moved.up).toContain(away);
  expect(moved.top).toContain(away);
  expect(moved.second).toContain(home);
  expect(new Set([...moved.top, ...moved.second]).size).toBe(36);
  expect(germanExchange(former, { ...played, winner: home })).toBeNull();
  expect(germanExchange(now, played)).toBeNull();
  const penalties = { ...played, aet: true, pens: true, winner: home };
  expect(germanExchange(now, penalties)?.up).toHaveLength(2);
  expect(germanExchange(now, penalties)?.top).toContain(home);
  expect(germanExchange(now, { ...penalties, winner: away })?.up).toHaveLength(3);
  expect(germanExchange(now, { ...penalties, homeGoals: 5 })).toBeNull();
  expect(germanExchange(now, { ...penalties, away: second.table[1].club })).toBeNull();
});

it('blocks incomplete, overlapping and inconsistent fields', () => {
  expect(germanRace(2010, 0, first, first)).toBeNull();
  expect(germanRace(2010, 0, { ...first, results: {} }, second)).toBeNull();
  expect(germanRace(2010, 0, { ...first, clubs: first.clubs.slice(1) }, second)).toBeNull();
  const table = first.table.map((r, i) => i ? r : { ...r, pts: r.pts + 1 });
  expect(germanRace(2010, 0, { ...first, table }, second)).toBeNull();
  const results = { ...second.results, [Object.keys(second.results)[0]]: [1, -1] as [number, number] };
  expect(germanRace(2010, 0, first, { ...second, results })).toBeNull();
});

it('accepts only points deductions explained by this season’s ruling', () => {
  const table = first.table.map((r, i) => i ? r : { ...r, pts: r.pts - 3,
    financialRuling: { season: 1, response: 'settle', deduction: 3 } });
  expect(germanRace(2010, 0, { ...first, table, season: 1 }, second)).not.toBeNull();
  expect(germanRace(2010, 0, { ...first, table, season: 2 }, second)).toBeNull();
  const wrong = table.map(t => 'financialRuling' in t ? { ...t, financialRuling: { season: 1, response: 'defend', deduction: 3 } } : t);
  expect(germanRace(2010, 0, { ...first, table: wrong, season: 1 }, second)).toBeNull();
});
