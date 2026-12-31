import { describe, expect, it } from 'vitest';
import archive from '@/data/spanishCareerCalendar.json';
import { copaChampion, copaDivision, copaField, copaResult, drawCopaField, type CopaGame } from '@/lib/soccerCareerCopaField';
import { cupFor, readCupRun, type CupRun } from '@/lib/soccerCareerCup';
import { runningAggregate, savedCupReplay, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';

function row(year: 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025, club: string, seed: number, version: 1 | 2 = 1) {
  const members = archive[year].clubs.map(name => ({ club: name, strength: name === club ? 63 : 57 }));
  const cupRun = drawCopaField({ year, club, status: cupFor('Spain', year), seedKey: [year, club, seed].join('|'),
    apps: 39, goals: 17, clubs: [], chance: 0.1, won: false, includeOpening: true, recordMoments: true }, members, version)!;
  return { year, club, cupRun, domesticCup: copaChampion(cupRun, club) === club } as SeasonRecord;
}

describe('Expanded Copa del Rey draws', () => {
  it('follows the right knockout path from the first round and keeps the Ourense clubs apart', () => {
    expect(copaField(2019, 'Alaves', 2)?.replaced).toBe('Sevilla');
    expect(copaField(2024, 'Real Valladolid', 2)?.replaced).toBe('Ourense CF');
    expect(copaDivision(2024, 'Pontevedra')).toBe(4);
    const oviedo = copaField(2025, 'Real Oviedo', 2)!;
    expect(oviedo.replaced).toBe('Athletic Bilbao');
    expect(oviedo.fixtures[0]).toEqual([13, 'Cultural Leonesa', 'Real Oviedo']);
    expect(copaResult(2019, { a: 'Badajoz', b: 'Granada', first: [1, 1], second: [1, 1], extra: [1, 1] }))
      .toMatchObject({ winner: 'Badajoz', awayGoals: true });
  });

  for (const [year, replacements] of [[2019, 10], [2022, 8], [2023, 6], [2024, 8], [2025, 9]] as const) {
    it(year + ' checks every club and the draw rule on reload without upgrading earlier saves', () => {
      let alternate = 0, lowerHome = 0, lowerAway = 0, checkedHost = false;
      for (const club of archive[year].clubs) {
        expect(copaField(year, club)).toBeNull();
        const field = copaField(year, club, 2)!;
        alternate += Number(!!field.replaced);
        const teams = field.fixtures.flatMap(([, a, b]) => [a, b]);
        expect(new Set(teams).size).toBe(16);
        expect(teams).toContain(club);
        for (let seed = 0; seed < 4; seed++) {
          const saved = row(year, club, seed, 2);
          const read = readCupRun(JSON.parse(JSON.stringify(saved)))!;
          expect(read.copa).toEqual(saved.cupRun!.copa);
          if (read.copa?.v !== 2) throw Error('No draw');
          const games = read.copa.games;
          const pool = new Set(games.slice(0, 8).map(g => copaResult(year, g)!.winner));
          for (const [i, { a, b }] of games.slice(8, 12).entries()) {
            const home = copaDivision(year, a), away = copaDivision(year, b);
            if (year >= 2023) {
              const tiers = Array.from(pool, name => copaDivision(year, name));
              expect(home).toBe(Math.max(...tiers));
              expect(away).toBe(Math.min(...tiers));
            }
            expect(pool.delete(a)).toBe(true);
            expect(pool.delete(b)).toBe(true);
            lowerHome += Number(home > away);
            lowerAway += Number(home < away);
            if (!checkedHost && year !== 2022 && home > away && a !== club && b !== club) {
              // Reverse just the ground, preserving the winner and score from each club's perspective.
              const changed = structuredClone(saved);
              const draw = changed.cupRun!.copa!;
              if (draw.v !== 2) throw Error('No draw');
              const game = draw.games[8 + i];
              if (game.extra) continue;
              [game.a, game.b] = [b, a];
              game.first.reverse();
              expect(readCupRun(changed)).toBeNull();
              checkedHost = true;
            }
          }
        }
      }
      expect(alternate).toBe(replacements);
      expect(lowerHome).toBeGreaterThan(0);
      if (year === 2022) expect(lowerAway).toBeGreaterThan(0);
      else {
        expect(lowerAway).toBe(0);
        expect(checkedHost).toBe(true);
      }
    });
  }
});

describe('Two editions of the Copa del Rey', () => {
  it('keeps all real pairings, home clubs, late ties and the derby completion date', () => {
    expect(copaField(2020, 'Barcelona')!.fixtures).toEqual([
      [26, 'Real Valladolid', 'Levante'], [26, 'Real Betis', 'Real Sociedad'], [26, 'Girona', 'Villarreal'],
      [27, 'Sevilla', 'Valencia'], [27, 'Rayo Vallecano', 'Barcelona'], [27, 'Almería', 'Osasuna'],
      [28, 'Navalcarnero', 'Granada'], [28, 'Alcoyano', 'Athletic Bilbao'],
    ]);
    expect(copaField(2021, 'Barcelona')!.fixtures).toEqual([
      [15, 'Mallorca', 'Espanyol'], [15, 'Girona', 'Rayo Vallecano'], [15, 'Sporting Gijón', 'Cádiz'],
      [16, 'Atlético Baleares', 'Valencia'], [16, 'Real Betis', 'Sevilla'], [19, 'Real Sociedad', 'Atletico Madrid'],
      [20, 'Elche', 'Real Madrid'], [20, 'Athletic Bilbao', 'Barcelona'],
    ]);
    expect(copaField(2020, 'Real Madrid')!.replaced).toBe('Alcoyano');
    expect(copaField(2020, 'Atletico Madrid')!.replaced).toBe('Barcelona');
    expect(copaField(2021, 'Levante')!.replaced).toBe('Real Madrid');
    expect(copaField(2021, 'Girona')).toBeNull();
    expect(copaField(2019, 'Real Madrid')).toBeNull();
  });

  it('distinguishes away goals in either leg, including extra time, from 2021/22 shootouts', () => {
    const semi: CopaGame = { a: 'Sevilla', b: 'Barcelona', first: [2, 1], second: [0, 1] };
    expect(copaResult(2020, semi)).toMatchObject({ winner: 'Barcelona', awayGoals: true, goals: [2, 2] });
    expect(copaResult(2020, { ...semi, first: [1, 0], second: [1, 2] })).toMatchObject({ winner: 'Sevilla', awayGoals: true });
    expect(copaResult(2021, semi)).toBeNull();
    const extra: CopaGame = { ...semi, first: [1, 1], second: [1, 1], extra: [1, 1] };
    expect(copaResult(2020, extra)).toMatchObject({ winner: 'Sevilla', awayGoals: true });
    expect(copaResult(2021, extra)).toBeNull();
    expect(copaResult(2021, { ...extra, kicks: '010101' })).toMatchObject({ winner: 'Barcelona', pens: [0, 3], goals: [3, 3] });
    expect(copaResult(2021, { ...extra, kicks: '0101010' })).toBeNull();
    expect(copaResult(2020, { ...semi, extra: [0, 0] })).toBeNull();
    expect(copaResult(2020, { ...semi, first: [1, 1], extra: [0, 0] })).toBeNull();
    expect(copaResult(2020, { ...extra, extra: [0, 0], kicks: '101010' })).toMatchObject({ winner: 'Sevilla', pens: [3, 0] });
  });

  for (const year of [2020, 2021] as const) {
    it(year + ' keeps the 20 possible player clubs and checks every advancing team on reload', () => {
      let changes = 0, lowerHosts = 0, lowerVisitors = 0;
      for (const club of archive[year].clubs) {
        const field = copaField(year, club)!;
        changes += Number(!!field.replaced);
        const entrants = field.fixtures.flatMap(([, a, b]) => [a, b]);
        expect(new Set(entrants).size).toBe(16);
        expect(entrants).toContain(club);
        if (field.replaced) expect(entrants).not.toContain(field.replaced);
        for (const [, a, b] of field.fixtures) expect(copaDivision(year, a)).toBeGreaterThanOrEqual(copaDivision(year, b));
        for (let seed = 0; seed < 4; seed++) {
          const saved = row(year, club, seed);
          const read = readCupRun(JSON.parse(JSON.stringify(saved)))!;
          expect(read.stages).toEqual(saved.cupRun!.stages);
          expect(read.copa).toEqual(saved.cupRun!.copa);
          const draw = read.copa!;
          if (draw.v !== 2) throw Error('No field');
          // RFEF's open draw applies even when a lower division survives.
          for (const { a, b } of draw.games.slice(8, 12)) {
            if (copaDivision(year, a) > copaDivision(year, b)) lowerHosts++;
            if (copaDivision(year, b) > copaDivision(year, a)) lowerVisitors++;
          }
          let pool = entrants;
          for (const round of [draw.games.slice(0, 8), draw.games.slice(8, 12), draw.games.slice(12, 14)]) {
            expect(round.flatMap(g => [g.a, g.b]).sort()).toEqual([...pool].sort());
            pool = round.map(g => copaResult(year, g)!.winner);
          }
          const finalist = pool.includes(club);
          expect(draw.games.length).toBe(finalist ? 14 : 15);
          expect(finalist ? [club, read.stages[3].opp].sort() : [draw.games[14].a, draw.games[14].b].sort()).toEqual(pool.sort());
          expect(pool).toContain(copaChampion(read, club));
          expect(readCupRun({ ...saved, domesticCup: !saved.domesticCup })).toBeNull();
        }
      }
      expect(changes).toBe(year === 2020 ? 9 : 7);
      expect(lowerHosts).toBeGreaterThan(0);
      expect(lowerVisitors).toBeGreaterThan(0);
    });

    it(year + ' replays the player’s side, including both legs, extra time and every kick', () => {
      const found = new Set<string>();
      for (let seed = 0; seed < 300; seed++) {
        const saved = row(year, 'Real Madrid', seed);
        const run = saved.cupRun!;
        if ('roundsV1' in run) throw Error('A historical Copa draw cannot be a modern cup archive');
        const legs = run.copa!.legs[0];
        const kind = legs?.awayGoals ? 'away' : legs?.shootout ? 'pens' : legs?.at90 ? 'extra' : legs ? 'aggregate' : 'early';
        if (found.has(kind)) continue;
        const career = { lastUCLResult: null };
        const report = savedSeasonCompetitions(career, saved).find(c => c.id === 'domestic')!;
        expect(report.note).toContain(copaChampion(run, saved.club));
        for (const [i, tie] of run.stages.entries()) {
          const steps = savedCupSteps(career, saved, report, i);
          const replay = savedCupReplay(career, saved, report, i);
          expect(replay.steps).toEqual(steps);
          const totals = steps.map((_, index) => runningAggregate(steps, replay.returnLeg, index));
          if (i === 2) {
            const regulation = legs.at90 ?? legs.second;
            const end = legs.first.map((n, side) => n + legs.second[side]);
            expect(totals).toEqual([null, legs.first.map((n, side) => n + regulation[side]),
              ...(legs.at90 ? [end] : []), null, ...steps.filter(s => s.shootout).map(() => end)]);
          } else {
            expect(replay.returnLeg).toBeUndefined();
            expect(totals.every(t => t === null)).toBe(true);
          }
          const score = i === 0 ? run.opening! : i === 3 ? run.final! : tie;
          const pens = i === 3 ? run.final! : tie;
          expect(steps.at(-1)?.score).toEqual(pens.pensFor === undefined
            ? [score.for, score.against] : [pens.pensFor, pens.pensAgainst]);
          if (i === 2) {
            expect(steps[0].score).toEqual(legs.first);
            expect(steps[1].score).toEqual(legs.at90 ?? legs.second);
            if (legs.awayGoals) expect(steps.at(-1)!.detail).toContain('on away goals');
            if (legs.shootout) expect(steps.filter(s => s.label.startsWith('Kick '))).toHaveLength(legs.shootout.kicks.length);
          }
        }
        found.add(kind);
      }
      expect([...found].sort()).toEqual(year === 2020 ? ['aggregate', 'away', 'early', 'extra', 'pens'] : ['aggregate', 'early', 'extra', 'pens']);
    });
  }

  it('rejects replayed losers, wrong hosts, split totals, false champions and malformed saves', () => {
    const saved = row(2021, 'Real Madrid', 1);
    const broken = (edit: (games: CopaGame[], run: CupRun) => void) => {
      const copy = structuredClone(saved);
      const run = copy.cupRun!;
      if ('roundsV1' in run || run.copa?.v !== 2) throw Error('No draw');
      edit(run.copa.games, run);
      expect(readCupRun(copy)).toBeNull();
    };
    broken(games => { [games[0].a, games[0].b] = [games[0].b, games[0].a]; });
    broken(games => { games[8].a = games[8].b; });
    broken(games => { games[13].second = undefined; });
    broken(games => { games[2].first = [0, -1]; });
    broken(games => { games.pop(); });
    broken(games => { games[2] = null!; });
    broken((_, run) => { run.opening!.for++; });
    broken((_, run) => { run.copa!.legs.push({ stage: 'SF', homeFirst: false, first: [0, 0], second: [0, 0] }); });
    broken((_, run) => { run.stages[0].won = !run.stages[0].won; });
  });
});
