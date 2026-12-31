import { describe, expect, it } from 'vitest';
import archive from '@/data/spanishCareerCalendar.json';
import { copaChampion, copaField, copaGameFor, copaResult, drawCopaField, type CopaGame } from '@/lib/soccerCareerCopaField';
import { calendarView, copaCalendar } from '@/lib/soccerCareerCopaCalendar';
import { playCopaLeg, validCopaSheet, type CopaSheet } from '@/lib/soccerCareerCopaLeg';
import { cupFor, readCupRun } from '@/lib/soccerCareerCup';

const year = 2018;
const club = 'Real Madrid';
const members = archive[year].clubs.map(name => ({ club: name, strength: name === club ? 68 : 54 }));
const league = { year, club, player: { position: 'ST', goalShare: .25, assistShare: .18, appearances: [] } };
function draw(seed: number, opening: CopaSheet[] = []) {
  const run = drawCopaField({ year, club, status: cupFor('Spain', year), seedKey: '2018-test-' + seed,
    apps: 45, goals: 13, clubs: [], chance: .1, won: false, includeOpening: true, recordMoments: true }, members, 3, [], opening);
  if (run?.copa?.v !== 2) return null;
  run.copa.calendar = 1;
  return { run, field: run.copa };
}

describe('2017-18 two-leg Copa rounds', () => {
  it('retains each earlier draw and seeds 2017-18 only in new careers', () => {
    for (const option of [1, 2, 3] as const) expect(copaField(2017, club, option)).toBeNull();
    for (let y = 2018; y <= 2025; y++) expect(copaField(y, club, 4)).toEqual(copaField(y, club, 3));
    expect(copaField(2016, club, 4)).toBeNull();
    expect(copaField(2017, 'Numancia', 4)).toBeNull();
    expect(copaField(2017, 'Malaga', 4)?.fixtures[6]).toEqual([4, 'Malaga', club]);
    expect(copaField(2017, 'Real Sociedad', 4)?.fixtures[0]).toEqual([3, 'Real Sociedad', 'Atletico Madrid']);
    for (const team of archive[2017].clubs) {
      const names = copaField(2017, team, 4)!.fixtures.flatMap(([, a, b]) => [a, b]);
      expect(new Set(names).size).toBe(16);
      expect(names.filter(c => c === team)).toHaveLength(1);
    }
  });

  it('advances Leganés twice on away goals with opposite first-leg results', () => {
    for (const tie of [
      { a: 'Leganés', b: 'Villarreal', first: [1, 0], second: [1, 2] },
      { a: 'Leganés', b: club, first: [0, 1], second: [2, 1] },
    ] satisfies CopaGame[]) {
      expect(copaResult(2017, tie)).toMatchObject({ winner: 'Leganés', goals: [2, 2], awayGoals: true });
      expect(copaResult(2017, { ...tie, extra: [0, 0] })).toBeNull();
    }
  });

  it('keeps the 3-3 Valencia aggregate separate from a 3-2 shootout', () => {
    const tie: CopaGame = { a: 'Valencia', b: 'Alaves', first: [2, 1], second: [1, 2], extra: [0, 0] };
    expect(copaResult(2017, tie)).toBeNull();
    // A synthetic kick sequence with the recorded shootout score.
    expect(copaResult(2017, { ...tie, kicks: '1111100000' })).toEqual({
      winner: 'Valencia', goals: [3, 3], awayGoals: false, pens: [3, 2],
    });
  });
});

describe('2018-19 two-leg Copa rounds', () => {
  it('keeps both earlier career editions on their original route', () => {
    expect(copaField(year, club)).toBeNull();
    expect(copaField(year, club, 2)).toBeNull();
    expect(copaField(year, 'Sporting Gijón', 3)).toBeNull();
    expect(copaField(year, 'Eibar', 3)?.fixtures[0]).toEqual([8, 'Eibar', 'Valencia']);
    expect(copaField(year, 'Celta Vigo', 3)?.fixtures[6]).toEqual([10, 'Real Betis', 'Celta Vigo']);
    for (let y = 2019; y <= 2025; y++) expect(copaField(y, club, 3)).toEqual(copaField(y, club, 2));
  });

  it('pairs each return date with its own opponent even if the order changes', () => {
    const { field, run } = draw(1)!;
    const days = copaCalendar(field, club, run.stages[3]?.opp);
    expect(days).toHaveLength(29);
    expect(days.slice(8, 16).map(m => [m.movedFrom ?? m.date, m.a])).toEqual([
      ['2019-01-15', 'Valencia'], ['2019-01-16', 'Atletico Madrid'], ['2019-01-15', 'Real Valladolid'],
      ['2019-01-17', 'Espanyol'], ['2019-01-16', 'Leganés'], ['2019-01-16', 'Sevilla'],
      ['2019-01-17', 'Real Sociedad'], ['2019-01-17', 'Barcelona'],
    ]);
    const kickoff = calendarView(run, club, 'opening', { v: 1, done: 0 }, 0)!;
    expect(kickoff.next).toMatchObject({ date: '2019-01-09', opponent: 'Leganés', ground: 'Home' });
    expect(kickoff.done).toHaveLength(0);
    const first = calendarView(run, club, 'opening', { v: 1, done: 1, review: true }, kickoff.next!.afterLeague)!;
    expect(first.next).toMatchObject({ date: '2019-01-16', ground: 'Away', firstLeg: first.done[0].score });
    expect(first.next).not.toHaveProperty('score');
    expect(first.done[0].aggregate).toBeUndefined();
    expect(first.done[0].outcome).toBe('First leg');
  });

  it.each([
    ['Girona', 'Atletico Madrid', 1, 3], ['Real Betis', 'Real Sociedad', 0, 2],
  ] as const)('uses away goals to advance %s after a level aggregate', (a, b, first, second) => {
    const game: CopaGame = { a, b, first: [first, first], second: [second, second] };
    expect(copaResult(year, game)).toMatchObject({ winner: a, awayGoals: true });
    expect(copaResult(year, { ...game, extra: [0, 0] })).toBeNull();
    expect(copaResult(2021, game)).toBeNull();
  });

  for (const round of ['Round of 16', 'Quarter-final'] as const) {
    it(round + ' only offers extra time after the return and advances to the correct round', () => {
      const game: CopaGame = { a: 'Barcelona', b: club, first: [1, 0], second: [0, 1], extra: [0, 1] };
      const regular = { fixture: 'fixture', calls: ['fast', 'fast'] as 'fast'[] };
      const extra = { ...regular, calls: [...regular.calls, 'fast' as const], extra: true as const };
      const first = playCopaLeg(league, game, regular.fixture, { round, back: false }, 0, regular)!;
      expect(first.sheet?.player?.home).toBe(false);
      expect(first.view.extraNeeded).toBe(false);
      expect(first.view.playoff.verdict).toBeUndefined();
      expect(playCopaLeg(league, game, regular.fixture, { round, back: false }, 0, extra)).toBeNull();
      const at90 = playCopaLeg(league, game, regular.fixture, { round, back: true }, 0, regular)!;
      expect(at90.view.extraNeeded).toBe(true);
      expect(at90.view.playoff.firstLeg).toEqual([0, 1]);
      expect(at90.sheet).toBeNull();
      const end = playCopaLeg(league, game, regular.fixture, { round, back: true }, 0, extra)!;
      expect(end.view.playoff.verdict).toContain(round === 'Round of 16' ? 'quarter-finals' : 'semi-finals');
      expect(end.sheet?.player?.home).toBe(true);
      expect(validCopaSheet(end.sheet!, game, club, true)).toBe(true);
    });
  }

  it('rejects a damaged first leg before scheduling the return', () => {
    const { field } = draw(1)!;
    const tie = copaGameFor(field, club, 'early')!;
    const first = playCopaLeg(league, tie, 'a', { round: 'Round of 16', back: false }, 0, 'sim')!.sheet!;
    const interim = draw(1, [first])!;
    expect(copaGameFor(interim.field, club, 'early')?.first).toEqual(first.regulation);
    expect(draw(1, [{ ...first, regulation: [-1, 0] }])).toBeNull();
    expect(draw(1, [{ ...first, shots: [] }])).toBeNull();
    expect(draw(1, [{ ...first, extra: [0, 0] }])).toBeNull();
  });

  it('rejects a mismatched venue, missing return or forged aggregate', () => {
    for (const kind of ['order', 'leg', 'total']) {
      const { field, run } = draw(1)!;
      const row = { year, club, cupRun: run, domesticCup: copaChampion(run, club) === club };
      expect(readCupRun(row)).toBeTruthy();
      const tie = copaGameFor(field, club, 'early')!;
      if (kind === 'order') [tie.a, tie.b] = [tie.b, tie.a];
      if (kind === 'leg') delete tie.second;
      if (kind === 'total') run.opening!.for++;
      expect(readCupRun(row)).toBeNull();
    }
  });
});
