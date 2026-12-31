import { expect, it, vi } from 'vitest';
import { ERA_LEAGUES } from '@/lib/clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { italianDivision2010, italianOpeningExchange2010, italianSecondFinish2010 } from '@/lib/clubManagerItalianDivision';
import { completeLeagueFinish, type LeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { italianMovement2010, italianSecondOrder2010 } from '@/lib/clubManagerItalianMovement';

function allDraws(clubs: string[]): LeagueFinish {
  const results: LeagueFinish['results'] = {};
  const d = (clubs.length - 1) * 2;
  for (const a of clubs) for (const b of clubs) if (a !== b) results[a + '|' + b] = [0, 0];
  return { season: 1, clubs, results, table: clubs.map(club => ({ club, w: 0, d, l: 0, gf: 0, ga: 0, pts: d })) };
}

const a = allDraws(ERA_LEAGUES.era2010.find(t => t.id === 'seriea2010')!.clubs);
const b = allDraws(ITALIAN_OPENING_2010.map(t => t.club));

it('keeps the two first-choice keeper options for all three thin pools and rejects later substitutes', () => {
  const keepers = (club: string) => ITALIAN_OPENING_2010.find(t => t.club === club)!.players
    .filter(p => p[2] === 'GK').map(p => [p[0], p[1]]);
  expect(keepers('Frosinone')).toEqual([['Pierluigi Frattali', 1985], ['Vincenzo Sicignano', 1974]]);
  expect(keepers('Padova')).toEqual([['Andrea Cano', 1976], ['Federico Agliardi', 1983]]);
  expect(keepers('Varese')).toEqual([['Café', 1985], ['Mathieu Moreau', 1983]]);
  expect(keepers('Vicenza')).toContainEqual(['Alberto Frison', 1988]);
});

it('resolves the summer moves and namesakes without borrowing later club records', () => {
  const squad = ITALIAN_OPENING_2010.flatMap(t => t.players.map(p => [p[0], p[1], t.club]));
  for (const row of [
    ['Ettore Marchi', 1985, 'Triestina'], ['Andrea Cristiano', 1984, 'Ascoli'],
    ['Jonas Portin', 1986, 'Padova'], ['Vasco Faísca', 1980, 'Ascoli'], ['Marc Lewandowski', 1989, 'Ascoli'],
    ['Andrea Soncin', 1978, 'Grosseto'], ['Antonio Di Nardo', 1979, 'Padova'], ['Davide Bianchi', 1987, 'Portogruaro'],
    ['Davide Succi', 1981, 'Padova'], ['Antonio Galardo', 1976, 'Crotone'], ['Mario Cassano', 1983, 'Piacenza'],
    ['Dominic Adiyiah', 1989, 'Reggina'], ['Simone Missiroli', 1986, 'Reggina'],
  ]) expect(squad.filter(p => p[0] === row[0])).toEqual([row]);
  expect(squad.some(p => p[0] === 'Kewullay Conteh')).toBe(false);
});

it('starts blank, replays the same rounds after reload and consumes no parent draw', () => {
  const rng = vi.spyOn(Math, 'random');
  try {
    const start = italianDivision2010(0, 0)!;
    const short = italianDivision2010(0, 6)!;
    const later = italianDivision2010(0, 42)!;
    expect(rng).not.toHaveBeenCalled();
    expect(start.reports).toEqual([]);
    expect(start.teams.flatMap(t => t.players).every(p => !p.starts && !p.minutes && !p.goals)).toBe(true);
    expect(short.reports).toEqual(later.reports.slice(0, 6));
    expect(completeLeagueFinish(short.field, 22)).toBe(false);
    expect(completeLeagueFinish(later.field, 22)).toBe(true);
    short.teams[0].players[0].goals += 100;
    expect(italianDivision2010(0, 6)!.teams).not.toEqual(short.teams);
  } finally { rng.mockRestore(); }
});

it('uses the same lots after reordering a complete tie and no guessed ranks without a draw', () => {
  const names = (field: LeagueFinish, seed: number) => italianSecondOrder2010(field, seed)!.map(r => r.club);
  const drawn = names(b, 0);
  expect(drawn).toEqual(names({ ...b, table: [...b.table].reverse() }, 0));
  expect(drawn).not.toEqual([...b.clubs].sort());
  expect(drawn).not.toEqual(names(b, 1));
  const finish = italianSecondFinish2010(0)!;
  expect(italianMovement2010(a, finish.field, finish.ties)).toBeNull();
  expect(italianMovement2010(a, finish.field, finish.ties, 'career', 0)).toBeTruthy();
});

it('fails closed on missing rounds, wrong divisions, later summers and invalid seeds', () => {
  for (const bad of [-1, 1.5, Infinity, NaN, 0x100000000]) {
    expect(italianDivision2010(0, bad)).toBeNull();
    expect(italianSecondFinish2010(bad)).toBeNull();
  }
  expect(italianDivision2010(1, 43)).toBeNull();
  const partial = structuredClone(a);
  delete partial.results[Object.keys(partial.results)[0]];
  expect(italianOpeningExchange2010(partial, 0)).toBeNull();
  expect(italianOpeningExchange2010(b, 0)).toBeNull();
  expect(italianOpeningExchange2010({ ...a, season: 2 }, 0)).toBeNull();
  const first = italianOpeningExchange2010(a, 0xffffffff)!;
  expect(first.changes.up).toHaveLength(3);
  expect(first.changes.down).toHaveLength(3);
  expect(first.changes.out).toHaveLength(4);
  expect(italianOpeningExchange2010(JSON.parse(JSON.stringify(a)), 0xffffffff)).toEqual(first);
});
