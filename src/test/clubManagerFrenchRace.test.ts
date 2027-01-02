import { describe, expect, it } from 'vitest';
import { frenchOrder } from '@/data/ligue1Seasons';
import { recordPromotionResult } from '@/lib/clubManagerChampionshipPlayoffs';
import { frenchDivision, frenchDrop, frenchExpansion, frenchMembership, frenchOpening } from '@/lib/clubManagerFrenchMovement';
import { frenchTie, type FrenchPlayoffs } from '@/lib/clubManagerFrenchPlayoffs';
import { frenchPlayoffExchange, frenchRace, frenchRun, validFrenchDraw } from '@/lib/clubManagerFrenchRace';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';
import scores from './fixtures/frenchTransition.json';

type Source = [string, number[], ([number, number] | null)[]];
function actual(id: '2023-1' | '2023-2'): LeagueFinish {
  const rows = scores[id] as Source[];
  const results: LeagueFinish['results'] = {};
  const table = rows.map(([club, [, w, d, l, gf, ga, pts, adjustment], games]) => {
    for (const [i, score] of games.entries()) if (score) results[club + '|' + rows[i][0]] = [...score];
    // Compare on-field results. One-point administrative rulings are
    // checked against the published source separately from career rules.
    return { club, w, d, l, gf, ga, pts: pts - adjustment };
  }).reverse();
  return { clubs: table.map(r => r.club).sort(), results, table };
}

const original = [...frenchOrder[2022]];
function ladder() {
  return frenchRace(2023, 4, actual('2023-1'), actual('2023-2'))!;
}

function played(field: FrenchPlayoffs) {
  recordPromotionResult(field.first, 4, field.first.home, 2, 2, true, false, true);
  field.second = frenchTie(field.third, field.first.home);
  recordPromotionResult(field.second, 5, field.third, 2, 0, true, false, false);
  field.barrage = frenchTie(field.third, field.topFlight);
  recordPromotionResult(field.barrage, 1, field.third, 2, 1, true, false, false);
  recordPromotionResult(field.barrage, 2, field.topFlight, 2, 2, false, true, false);
  return field;
}

// Each club beats every lower-ranked club twice. Supply all individual
// scores, with membership and table order independent of finishing order.
function season(clubs: string[]): LeagueFinish {
  const results: LeagueFinish['results'] = {};
  const table = clubs.map((club, i) => {
    for (const [j, opponent] of clubs.entries()) {
      if (i !== j) results[club + '|' + opponent] = i < j ? [1,0] : [0,1];
    }
    const w = 2 * (clubs.length - i - 1), l = 2 * i;
    return { club, w, d: 0, l, gf: w, ga: l, pts: w * 3 };
  }).reverse();
  return { clubs: [...clubs].sort(), results, table };
}

describe('French playoffs in a historical manager world', () => {
  it('replays 686 league scores, the two direct qualifiers and all four 2024 playoff scores', () => {
    const race = ladder();
    expect(race.draw.topFlight).toBe('Metz');
    expect(race.lower.slice(0, 5)).toEqual(['Auxerre', 'Angers', 'Saint-Étienne', 'Rodez', 'Paris FC']);
    expect(validFrenchDraw(race, race.draw, 'Rodez')).toBe(true);
    expect(frenchPlayoffExchange(race, race.draw, original)).toBeNull();
    const field = played(structuredClone(race.draw));
    expect(field.barrage).toMatchObject({ winner: 'Saint-Étienne', homeGoals: 4, awayGoals: 3, aet: true });
    expect(validFrenchDraw(race, field)).toBe(true);
    const next = frenchPlayoffExchange(race, field, original)!;
    expect(next.up).toEqual(['Auxerre', 'Angers', 'Saint-Étienne']);
    expect(next.down).toEqual(['Metz', 'Lorient', 'Clermont']);
    expect(next.top).toEqual([...frenchOrder[2024]].sort());
    expect(next.second).toContain('Bordeaux');
    expect(next.national).toContain('Troyes');
    expect(next.national).toHaveLength(17);
    expect(frenchRun(field, 'Metz')).toBe('top');
    expect(frenchRun(field, 'Troyes')).toBeUndefined();
  });

  it('requires every fixture in both divisions and rejects a disputed final table', () => {
    const top = actual('2023-1'), lower = actual('2023-2');
    for (const field of [top, lower]) {
      const key = Object.keys(field.results)[0];
      const line = field.results[key];
      delete field.results[key];
      expect(frenchRace(2023, 4, top, lower)).toBeNull();
      field.results[key] = line;
      field.table[0].pts++;
      expect(frenchRace(2023, 4, top, lower)).toBeNull();
      field.table[0].pts--;
    }
    expect(frenchRace(2022, 3, top, lower)).toBeNull();
    expect(frenchRace(2024, 5, top, lower)).toBeNull();
  });

  it('checks each opponent, winner, score and tiebreak before the summer', () => {
    const race = ladder();
    const field = played(structuredClone(race.draw));
    const edits: ((f: FrenchPlayoffs) => void)[] = [
      f => f.season++, f => { f.first.aet = true; }, f => { delete f.first.pens; },
      f => { f.second!.away = 'Paris FC'; }, f => { f.second!.winner = 'Rodez'; },
      f => { f.barrage!.homeGoals = 3; }, f => { f.barrage!.byAwayGoals = true; },
      f => { f.barrage!.leg2!.homeGoals = -1; }, f => { delete f.barrage!.leg1; },
      f => { f.national = frenchTie('Metz', 'Rodez'); },
    ];
    for (const edit of edits) {
      const altered = structuredClone(field);
      edit(altered);
      expect(validFrenchDraw(race, altered)).toBe(false);
      expect(frenchPlayoffExchange(race, altered, original)).toBeNull();
    }
  });

  it.each([2005, 2010, 2015, 2020])('retains the %i field, then settles simultaneous playoffs without double-counting away goals', start => {
    const base = [...frenchOrder[start]];
    const opening = frenchOpening(base)!;
    const top = [...base.slice(0,16), ...opening.second.slice(0,2)];
    const lower = [...opening.second.slice(2,16), ...base.slice(16), 'Concarneau', 'Dunkerque'];
    const season23 = frenchRace(2023, 2024 - start, season(top), season(lower))!;
    const next = frenchPlayoffExchange(season23, played(structuredClone(season23.draw)), base)!;
    const names = { ['ligue1'+start]: next.top, ['ligue2'+start]: next.second, ['national'+start]: next.national };
    expect(frenchMembership(names, start, 2024, base, true)).toEqual(names);
    expect(frenchMembership(names, start, 2024, base)).toBeNull();
    expect(frenchExpansion(base)).toHaveLength(11);
    const swapped = structuredClone(names);
    [swapped['national'+start][1], swapped['ligue2'+start][next.second.indexOf('Martigues')]] =
      ['Martigues', next.national[1]];
    expect(frenchMembership(swapped, start, 2024, base, true)).toBeNull();
    const third = season(next.national);
    const run = () => frenchRace(2024, 2025 - start, season(next.top), season(next.second), third);
    const race = run()!;
    delete third.results[Object.keys(third.results)[0]];
    expect(run()).toBeNull();
    const field = played(structuredClone(race.draw));
    const playoff = field.national!;
    expect(frenchRun(field, playoff.home)).toBe('national');
    expect(frenchRun(field, playoff.away)).toBe('national');
    recordPromotionResult(playoff, 1, playoff.home, 0, 0, false, false, false);
    expect(validFrenchDraw(race, field, playoff.away)).toBe(true);
    expect(validFrenchDraw(race, field, field.topFlight)).toBe(false);
    expect(frenchPlayoffExchange(race, field, base)).toBeNull();
    recordPromotionResult(playoff, 2, playoff.away, 2, 2, true, true, true);
    const retained = frenchPlayoffExchange(race, field, base)!;
    expect(retained.second).toContain(playoff.away);
    expect(retained.national).toContain(playoff.home);
    expect(retained.incoming).toHaveLength(2);
    playoff.winner = playoff.home;
    field.barrage = frenchTie(field.third, field.topFlight);
    recordPromotionResult(field.barrage, 1, field.third, 1, 0, true, false, false);
    recordPromotionResult(field.barrage, 2, field.topFlight, 2, 0, true, false, false);
    const promoted = frenchPlayoffExchange(race, field, base)!;
    expect(promoted.up).toHaveLength(2);
    expect(promoted.top).toContain(field.topFlight);
    expect(promoted.second).toContain(playoff.home);
    expect(promoted.national).toContain(playoff.away);
    expect(promoted.incoming).toHaveLength(3);
    const rules = { historicalFrenchPyramid: 1 as const, historicalFrenchPlayoffs: 1 as const, startYear: start, season: 2025 - start };
    expect(frenchDivision(rules, 'national'+start)).toBe(3);
    expect(frenchDrop(rules, 'national'+start)).toBe(0);
    expect(frenchDrop(rules, 'ligue2'+start)).toBe(2);
    expect(frenchDrop({ ...rules, season: rules.season - 1 }, 'ligue2'+start)).toBe(4);
  });
});
