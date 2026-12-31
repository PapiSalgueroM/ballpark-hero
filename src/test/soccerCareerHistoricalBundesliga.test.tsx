import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LeagueChampions } from '@/components/soccer/LeagueChampions';
import { PlayedLeagueOffer, PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { CAREER_CLUB_POOL } from '@/data/soccerCareerClubPool';
import { recordedGermanPlayoff, simulateGermanPlayoff } from '@/lib/soccerBundesligaPlayoff';
import { clubCupEntry, entryReason } from '@/lib/soccerCareerCupEntry';
import { historicalBundesligaMembers, historicalBundesligaStrength } from '@/lib/soccerCareerHistoricalBundesliga';
import { formatForSeason } from '@/lib/soccerCareerPlayedFormats';
import { openPlayedLeague, playedLeagueView, readPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';

afterEach(cleanup);

it('uses the correct field and the previous finish, including promoted teams with no prior Bundesliga season', () => {
  for (let year = 2005; year <= 2025; year++) {
    const teams = historicalBundesligaMembers(year, 'Bayern Munich')!;
    expect(teams).toHaveLength(18);
    for (const name of teams) expect(historicalBundesligaMembers(year, name)).toEqual(teams);
  }
  expect(historicalBundesligaMembers(2005, 'MSV Duisburg')).toContain('Kaiserslautern');
  expect(historicalBundesligaMembers(2006, 'Alemannia Aachen')).not.toContain('MSV Duisburg');
  expect(historicalBundesligaMembers(2015, 'FC Ingolstadt 04')).toContain('Darmstadt');
  expect(historicalBundesligaMembers(2015, 'Leipzig')).toBeNull();
  expect(historicalBundesligaStrength(2016)('Leipzig')).toBe(1);
  expect(historicalBundesligaStrength(2017)('Leipzig')).toBeCloseTo(4.5 - 3.5 / 17);
  for (const y of [2004, 2026, 2022.1, NaN]) expect(historicalBundesligaMembers(y, 'Dortmund')).toBeNull();
});

it('reconciles both grounds, the real winner and next season for every German relegation playoff since 2008', () => {
  const away: number[] = [], promotion: number[] = [], extra: number[] = [], shootouts: number[] = [];
  for (let year = 2008; year <= 2025; year++) {
    const game = recordedGermanPlayoff(year)!;
    const current = historicalBundesligaMembers(year, 'Dortmund')!;
    const next = year < 2025 ? historicalBundesligaMembers(year + 1, 'Dortmund')!
      : CAREER_CLUB_POOL.filter(row => row.league === 'Bundesliga').map(row => row.name);
    expect(current).toContain(game.first);
    expect(current).not.toContain(game.second);
    expect(next).toContain(game.winner);
    expect(next).not.toContain(game.loser);
    expect(game.aggregate).toEqual([game.leg1[0] + game.leg2[1], game.leg1[1] + game.leg2[0]]);
    if (game.awayGoals) away.push(year);
    if (game.extraTime) extra.push(year);
    if (game.shootout) shootouts.push(year);
    if (game.winner === game.second) promotion.push(year);
  }
  expect(away).toEqual([2013, 2018, 2019]);
  expect(extra).toEqual([2014, 2023, 2025]);
  expect(shootouts).toEqual([2023]);
  expect(promotion).toEqual([2008, 2011, 2018, 2025]);
  expect(recordedGermanPlayoff(2023)).toMatchObject({ shootout: [5, 6], winner: 'Bochum' });
  expect(recordedGermanPlayoff(2007)).toBeNull();
  expect(recordedGermanPlayoff(2026)).toBeNull();
});

it('keeps real scores behind the archive cutoff and names the second-leg shootout teams in order', () => {
  const view = render(<LeagueChampions through={2023} />);
  fireEvent.click(screen.getByText('League champions · Real history'));
  fireEvent.change(screen.getByLabelText('Count titles by country'), { target: { value: 'Germany' } });
  const region = () => screen.getByRole('region', { name: 'Bundesliga playoff' });
  expect(region()).toBeVisible();
  expect(region()).toHaveTextContent('Bochum stay up on penalties.');
  expect(region()).toHaveTextContent('Fortuna Düsseldorf 5-6 Bochum');
  view.rerender(<LeagueChampions through={2018} />);
  expect(region()).toHaveTextContent('Union Berlin go up on away goals.');
  view.rerender(<LeagueChampions through={2007} />);
  expect(screen.queryByRole('region', { name: 'Bundesliga playoff' })).toBeNull();
  expect(screen.getByText(/bottom three went down/)).toBeVisible();
});

it('handles level scores in both playoff eras, including a shootout and an extra-time winner', () => {
  const methods = new Set<string>();
  for (const y of [2020, 2021]) {
    for (let i = 0; i < 160; i++) {
      const game = simulateGermanPlayoff(y, 'Dortmund', 'edition-' + i)!;
      expect(game).toEqual(simulateGermanPlayoff(y, 'Dortmund', 'edition-' + i));
      const [home, away] = game.aggregate;
      if (game.awayGoals) {
        expect(y).toBe(2020);
        expect(home).toBe(away);
        expect(game.winner).toBe(game.leg2[1] > game.leg1[1] ? game.first : game.second);
        methods.add('away');
      } else if (game.shootout) {
        expect(game.extraTime && home === away).toBe(true);
        expect(game.winner).toBe(game.shootout[1] > game.shootout[0] ? game.first : game.second);
        methods.add('shootout');
      } else {
        expect(home).not.toBe(away);
        expect(game.winner).toBe(home > away ? game.first : game.second);
        methods.add(game.extraTime ? 'extra' : 'aggregate');
      }
    }
  }
  expect(methods.size).toBe(4);
  expect(simulateGermanPlayoff(2007, 'Dortmund', 'a')).toBeNull();
});

// Controlled double round robin. Every higher indexed team loses both
// games against the lower index, so no drawing of lots can affect a cutoff.
function table(year: number) {
  const field = historicalBundesligaMembers(year, 'Bayern Munich')!;
  const club = field[15];
  const league = openPlayedLeague({ league: 'Bundesliga', club, year, seed: 712,
    members: field.map(name => ({ club: name, strength: 62 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  const opening = playedLeagueView(league)!;
  expect(opening.germanPlayoff).toBeUndefined();
  league.rounds = opening.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => field.indexOf(home) < field.indexOf(away) ? [1, 0] : [0, 1]);
    const own = matches.findIndex(match => match.home === club || match.away === club);
    return { scores, appearance: null, goals: [{ minute: 65, side: scores[own][0] ? 'home' : 'away' }] };
  });
  return { field, league, view: playedLeagueView(league)! };
}

it.each([2007, 2008, 2023])('keeps the %i survival result distinct from real history and regular fixtures', year => {
  const { field, league, view } = table(year);
  expect(view).toMatchObject({ state: 'finished', totalRounds: 34, ownPlace: 16, relegationPlaces: year < 2008 ? 3 : 2 });
  expect(view.rounds.flatMap(round => round.matches)).toHaveLength(306);
  expect(playedLeagueView(JSON.parse(JSON.stringify(league)))).toEqual(view);
  expect(readPlayedLeague({ ...league, members: league.members.slice().reverse() })).toBeNull();
  const ui = render(<PlayedLeagueOffer league="Bundesliga" roundCount={34} historicalYear={year} onStart={() => {}} />);
  expect(screen.queryByText(/Career rules use direct/)).toBeNull();
  expect(screen.getByText(/simulated fixtures/)).toHaveTextContent(year === 2023 ? 'top 5' : 'Place 3 enters qualifying');
  ui.rerender(<PlayedLeagueSeason view={view} disabled={false} />);
  expect(screen.queryByText(/Your club stays up/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  if (year < 2008) {
    expect(view.germanPlayoff).toBeUndefined();
    expect(screen.getByText(/bottom three go down/)).toBeVisible();
  } else {
    const real = recordedGermanPlayoff(year)!;
    expect(view.germanPlayoff).toMatchObject({ first: field[15], second: real.second });
    expect(view.germanPlayoff!.first).not.toBe(real.first);
    expect(screen.getByRole('region', { name: 'Bundesliga playoff' })).toHaveTextContent('Both legs are simulated.');
  }
});

it.each([[2010, 3], [2011, 4], [2016, 4], [2017, 4], [2023, 5], [2024, 4], [2025, 4]])(
  'checks the Champions League cutoff and transfers after %i', (year, places) => {
    const { field, league } = table(year);
    const prior = { type: 'playing', year, club: league.club, leagueSize: 18, leagueFinish: 16,
      leagueTitle: false, playedLeague: league } as SeasonRecord;
    expect(formatForSeason('Bundesliga', year).qualifiedPlaces).toBe(places);
    const entry = (rank: number) => clubCupEntry({ seasons: [prior], lastUCLResult: null }, year + 1,
      { country: 'Germany', name: field[rank - 1], league: 'Bundesliga', tier: 1 });
    expect(entry(places - 1).status).toBe('in');
    expect(entry(places).status).toBe(year < 2017 ? 'draw' : 'in');
    expect(entry(places + 1).status).toBe('out');
    if (year < 2017) expect(entryReason(entry(places), 1)).toContain('Qualifying round');
  },
);
