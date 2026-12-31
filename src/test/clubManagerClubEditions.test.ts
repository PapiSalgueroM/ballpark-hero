import { afterEach, beforeAll, expect, it } from 'vitest';
import { ERA_LEAGUES, eraLeagueOf, registerLeagueOverrides } from '@/lib/clubManager';
import { ensureAllEraRosters, eraRostersRaw } from '@/lib/clubManagerEras';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';

beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => registerLeagueOverrides(null));

it('reconciles the archive against the source of every historical start', () => {
  let teams = 0, pairs = 0, thin = 0, players = 0;
  const names = new Set<string>();
  const comparable = new Set<string>();
  for (const [id, leagues] of Object.entries(ERA_LEAGUES)) {
    const rosters = eraRostersRaw(id);
    const source = JSON.stringify(rosters);
    for (const league of leagues) for (const club of league.clubs) {
      const editions = clubEditions(club);
      const here = editions.find(e => e.id === id)!;
      expect(here.leagueId).toBe(league.id);
      expect(here.name).toBe(club);
      const data = openingSnapshot(here)!;
      const rows = rosters[club];
      expect(data.players.map(p => p.name).sort()).toEqual(rows.map(p => p.n).sort());
      expect(data.players.every((p, i, list) => !i || list[i - 1].rating >= p.rating)).toBe(true);
      expect(data.age).toBeCloseTo(rows.reduce((n, p) => n + p.a, 0) / rows.length);
      expect(data.partial).toBe(rows.length < 8);
      expect(data.europeanPlace).not.toBeNull();
      if (data.partial) thin++;
      teams++;
      players += rows.length;
      pairs += editions.length - 1;
      names.add(editions[0].name);
      if (editions.length > 1) comparable.add(editions[0].name);
    }
    expect(JSON.stringify(rosters)).toBe(source);
  }
  expect({ teams, pairs, thin, players, clubs: names.size, comparable: comparable.size })
    .toEqual({ teams: 392, pairs: 802, thin: 19, players: 6907, clubs: 160, comparable: 111 });
});

it('pairs the two Verona names, keeps Chievo distinct and never invents another season', () => {
  const hellas = clubEditions('Hellas Verona');
  expect(hellas).toEqual(clubEditions('Verona'));
  expect(hellas.map(e => e.name).sort()).toEqual(['Hellas Verona', 'Verona']);
  expect(clubEditions('Chievo Verona').every(e => e.name === 'Chievo Verona')).toBe(true);
  expect(clubEditions('Blackpool').map(e => e.startYear)).toEqual([2010]);
  expect(clubEditions('No such club')).toEqual([]);
});

it('reads actual league rules, European entry and period ratings without a modern fallback', () => {
  const data = (name: string, year: number) => openingSnapshot(clubEditions(name).find(e => e.startYear === year)!)!;
  expect(data('Real Madrid', 2005).players[0]).toMatchObject({ name: 'Ronaldo', rating: 91 });
  expect(data('Real Madrid', 2015).players[0]).toMatchObject({ name: 'Cristiano Ronaldo', rating: 98 });
  expect(data('Real Madrid', 2020).rule).toMatchObject({ subs: 5, stops: 3 });
  expect(data('Arsenal', 2020).rule.subs).toBe(3);
  expect(data('Arsenal', 2020).europeanPlace).toBe(false);
  expect(data('Arsenal', 2015).europeanPlace).toBe(true);
});

it('leaves a live edited league intact when comparing opening records', () => {
  const before = clubEditions('Arsenal');
  const [england, germany] = ['premier2015', 'bundesliga2015'].map(id => ERA_LEAGUES.era2015.find(l => l.id === id)!);
  registerLeagueOverrides({
    [england.id]: england.clubs.map(c => c === 'Arsenal' ? 'Bayern Munich' : c),
    [germany.id]: germany.clubs.map(c => c === 'Bayern Munich' ? 'Arsenal' : c),
  });
  expect(eraLeagueOf('Arsenal', 'era2015')?.id).toBe(germany.id);
  expect(clubEditions('Arsenal')).toEqual(before);
  expect(openingSnapshot(before.find(e => e.id === 'era2015')!)?.leagueId).toBe(england.id);
  expect(eraLeagueOf('Arsenal', 'era2015')?.id).toBe(germany.id);
});
