import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initCareer, advanceProSeason, FALLBACK_CLUBS, repairCareer, simulateUCL, type CareerState } from '@/lib/soccerCareerEngine';
import { clubCupEntry, currentCupClub, playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { serializeSoccerCareerSave, parseSoccerCareerSave } from '@/lib/soccerCareerSave';
import { TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import { ClubCupReport } from '@/components/soccer-career/ClubCupReport';
import { EUROPEAN_STARTERS_2019, visitorScorers2019 } from '@/data/clubManagerEuropeanStarters2019';
import { leaguePathVisitors, callLeaguePath, leaguePathView, openLeaguePath, validLeaguePath } from '@/lib/soccerEuropeanQualifying';
import { historicalGroupVisitors, visitorAssociation } from '@/lib/clubManagerEuropeanVisitors';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';
import { firstStageShape, leadingUclRivalGoals } from '@/lib/soccerCareerContinental';
import { isLisbonRound } from '@/lib/uclTieRule';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { EuropeanPointsCard } from '@/components/soccer/EuropeanPointsCard';
import { playerClubPoints } from '@/lib/soccerEuropeanPoints';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function player(year = 2021, name = 'Qualifying', rank = 3): CareerState {
  const stats = { pace: 77, shooting: 78, passing: 79, dribbling: 78, defending: 79, physical: 78, reflexes: 77 };
  const start = initCareer(name, 'France', 'ST', '2020s', stats, 78, year - 1, FALLBACK_CLUBS, null, 90, null, null, 'Lille');
  return { ...start, phase: 'playing', currentClub: 'Lille', currentClubTier: 2, currentLeague: 'Ligue 1',
    currentClubCountry: 'France', age: 23, contractYearsLeft: 3, europeanAccess: 1, historicalLeagueFields: 1,
    seasons: [{ ...cupSeason, year: year - 1, club: 'Lille', clubCountry: 'France', leagueSize: 20, leagueFinish: rank }] };
}
function reopen(s: CareerState) {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(s, 1)) as CareerState);
}

describe('European access by season', () => {
  it('keeps earlier draws opt-in and records the 2021 guest associations', () => {
    const clubs = historicalGroupVisitors(2021, 1)!;
    expect(new Set(clubs).size).toBe(13);
    expect(clubs.filter(c => visitorAssociation(c, 1) === 'Russia')).toEqual(['Zenit']);
    expect(clubs.filter(c => visitorAssociation(c, 1) === 'Ukraine')).toEqual(['Shakhtar Donetsk','Dynamo Kyiv']);
    expect(historicalGroupVisitors(2021)).toBeNull();
  });
  it.each([2021,2022,2023])('uses the final table and the holder in %i without assigning a finish to a new club', year => {
    const s = player(year);
    const club = currentCupClub(s);
    expect(clubCupEntry(player(year, 'Second', 2), year, club)).toMatchObject({ status: 'in', reason: 'direct' });
    expect(clubCupEntry(s, year, club)).toMatchObject({ status: 'draw', reason: 'qualifying', path: { year, club: 'Lille' } });
    expect(clubCupEntry(player(year, 'Fourth', 4), year, club)).toMatchObject({ status: 'out', reason: 'direct' });
    expect(clubCupEntry(s, year, { ...club, name: 'Lyon' }).reason).toBe('draw');
    expect(clubCupEntry({ ...s, europeanAccess: undefined }, year, club).reason).toBe('draw');
    const name = ['Villarreal','Eintracht Frankfurt','Sevilla'][year - 2021];
    expect(clubCupEntry(s, year, { ...club, name, country: year === 2022 ? 'Germany' : 'Spain' })).toMatchObject({ status: 'in', reason: 'europa' });
    s.seasons[0].leagueSize = 18;
    expect(clubCupEntry(s, year, club).path).toBeUndefined();
  });

  it.each([2018, 2019, 2020])('keeps the original %i save and admits third in France only on the new access list', year => {
    const v1 = player(year);
    const third = reopen({ ...v1, europeanAccess: 2 });
    const club = currentCupClub(third);
    const guests = historicalGroupVisitors(year, 2)!;
    expect(new Set(guests).size).toBe(13);
    expect(guests.every(name => visitorAssociation(name, 2))).toBe(true);
    expect(historicalGroupVisitors(year, 1)).toBeNull();
    expect(clubCupEntry(v1, year, club).reason).toBe('draw');
    expect(clubCupEntry(third, year, club)).toMatchObject({ status: 'in', reason: 'vacancy', rank: 3 });
    const fourth = { ...player(year, 'Fourth', 4), europeanAccess: 2 as const };
    expect(clubCupEntry(fourth, year, club)).toMatchObject({ status: 'out', reason: 'vacancy' });
    expect(clubCupEntry(third, year, { ...club, name: 'Lyon' }).reason).toBe('draw');
    const name = ['Atlético Madrid', 'Chelsea', 'Sevilla'][year - 2018];
    expect(clubCupEntry(third, year, { ...club, name })).toMatchObject({ status: 'in', reason: 'europa' });
    expect(playCareerQualifier(third, 0, 'attack')).toBe(third);
    render(<TournamentRoutes career={third} onPatch={() => { throw Error('Unexpected edit'); }} />);
    expect(screen.getByText(/Top three go straight in/)).toBeTruthy();
    expect(screen.queryByText('Play leg 1')).toBeNull();
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('vacancy|' + year));
    const run = simulateUCL(third, { ...third.seasons[0], year });
    expect(run.qualified).toBe(true);
    expect(run.firstStage?.stages[0].games).toHaveLength(6);
    random.mockImplementation(keyedRng('vacancy|' + year));
    expect(simulateUCL(fourth, { ...fourth.seasons[0], year }).qualified).toBe(false);
  });

  it('settles the 2020 single match on kicks, then the playoff on away goals after extra time', () => {
    let path = openLeaguePath(2020, 'Lille', '781');
    const play = () => {
      path = JSON.parse(JSON.stringify(callLeaguePath(path, path.calls.length, 'balance')));
    };
    const { rerender } = render(<LeaguePathCard path={path} onPlay={play} />);
    expect(screen.getByText(/Third qualifying round · Single match/)).toBeTruthy();
    expect(screen.queryByText(/on aggregate/)).toBeNull();
    fireEvent.click(screen.getByText('Balanced'));
    fireEvent.click(screen.getByText('Play match'));
    rerender(<LeaguePathCard path={path} onPlay={play} />);
    expect(screen.getByText('Penalties · 6-7')).toBeTruthy();
    expect(screen.getByText(/Playoff · Leg 1 of 2/)).toBeTruthy();
    expect(screen.getByText(/Away goals break a tie/)).toBeTruthy();
    const before = leaguePathView(path);
    expect(before.rounds[0].every(t => t.legs.length === 1)).toBe(true);
    expect(before.rounds[1].every(t => !t.legs.length)).toBe(true);
    expect(callLeaguePath(path, 0, 'contain')).toBeNull();
    for (const leg of [1, 2]) {
      fireEvent.click(screen.getByText('Balanced'));
      fireEvent.click(screen.getByText('Play leg ' + leg));
      rerender(<LeaguePathCard path={path} onPlay={play} />);
    }
    expect(leaguePathView(path).rounds[1][0]).toMatchObject({ aggregate: [3,3], winner: 'Lille', byAwayGoals: true });
    expect(screen.getByText(/Lille through on away goals/)).toBeTruthy();
    expect(screen.getByText('You made the group stage!')).toBeTruthy();
    expect(callLeaguePath(path, 3, 'attack')).toBeNull();
    expect(validLeaguePath({ ...path, calls: [...path.calls, 'attack'] })).toBe(false);
  });

  it('gives a 2020 bye only to the playoff slot when a French place opens', () => {
    const path = openLeaguePath(2020, 'Lille', 'direct', null, true);
    const view = leaguePathView(path);
    expect(view.rounds[0]).toHaveLength(3);
    expect(view.rounds[0].flatMap(t => t.teams)).not.toContain('Krasnodar');
    expect(view.rounds[1][0].teams[0]).toBe('Krasnodar');
    expect(view.rounds.flatMap(r => r.flatMap(t => t.teams))).not.toContain('Lille');
    expect(validLeaguePath({ ...path, calls: ['balance'] })).toBe(false);
    render(<LeaguePathCard path={path} completed />);
    expect(screen.getByText(/No qualifying needed/)).toBeTruthy();
    expect(screen.queryByText(/ends in qualifying/)).toBeNull();
  });

  it('reopens between the legs without a reroll, advances only one leg and keeps the result after season end', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('qualifying-campaign'));
    let s = player();
    const initial = s;
    const { rerender, unmount } = render(<TournamentRoutes career={s} onPatch={fn => { s = fn(s); }} />);
    fireEvent.click(screen.getByText('Stay compact'));
    fireEvent.click(screen.getByText('Play leg 1'));
    expect(initial.qualifyingPath).toBeUndefined();
    expect(s.qualifyingPath?.calls).toEqual(['contain']);
    expect(playCareerQualifier(s, 0, 'attack')).toBe(s);
    const first = leaguePathView(s.qualifyingPath!);
    expect(first.next?.leg).toBe(2);
    s = reopen(s);
    expect(leaguePathView(s.qualifyingPath!)).toEqual(first);
    rerender(<TournamentRoutes career={s} onPatch={fn => { s = fn(s); }} />);
    fireEvent.click(screen.getByText('Push forward'));
    fireEvent.click(screen.getByText('Play leg 2'));
    expect(s.qualifyingPath?.calls).toEqual(['contain','attack']);
    const decided = leaguePathView(s.qualifyingPath!, true);
    const result = reopen(advanceProSeason(s, FALLBACK_CLUBS));
    expect(result.qualifyingPath).toBeUndefined();
    expect(result.lastUCLResult?.qualifying).toEqual(s.qualifyingPath);
    expect(result.lastUCLResult?.qualified).toBe(decided.through);
    expect(result.seasons.at(-1)?.clubCupRun).toEqual(result.lastUCLResult);
    unmount();
    render(<ClubCupReport career={result} />);
    expect(screen.getByText('Champions League qualifying')).toBeTruthy();
  });
  it('uses the same result for played and automatic legs, with no extra qualification roll or trophy for a loss', () => {
    const random = vi.spyOn(Math, 'random');
    const outcomes = new Set<boolean>();
    for (let i = 0; i < 40 && outcomes.size < 2; i++) {
      const s = player(2023, 'Path ' + i);
      const p = clubCupEntry(s, 2023, currentCupClub(s)).path!;
      let played = s;
      const auto = leaguePathView(p, true);
      for (let index = 0; index < 4; index++) played = playCareerQualifier(played, index, 'balance');
      expect(leaguePathView(played.qualifyingPath!)).toEqual(auto);
      random.mockImplementation(keyedRng('goal')).mockReturnValueOnce(0.999999);
      const result = simulateUCL(played, { ...s.seasons[0], year: 2023 });
      expect(result.qualified).toBe(auto.through);
      if (!result.qualified) expect(result).toMatchObject({ matches: [], playerGoals: 0, result: 'Qualifying', isTopScorer: false });
      else expect(result.firstStage?.stages[0].games).toHaveLength(6);
      outcomes.add(result.qualified);
    }
    expect(outcomes.size).toBe(2);
  });

  it('rejects invalid or stale commands and replaces a titleholder only in qualifying', () => {
    const p = openLeaguePath(2021, 'Lille', 'test', 'PSV');
    expect(leaguePathView(p, true).rounds.flat().flatMap(t => t.teams)).not.toContain('PSV');
    expect(callLeaguePath(p, 1, 'attack')).toBeNull();
    expect(validLeaguePath({ ...p, calls: Array(2) })).toBe(false);
    expect(validLeaguePath({ ...p, seed: p.seed + 1 }, p)).toBe(false);
    expect(callLeaguePath(openLeaguePath(2021, 'Lille', 'test', 'Lille'), 0, 'contain')).toBeNull();
    const s = player();
    for (const blocked of [{ ...s, retired: true }, { ...s, matchFixBanned: 3 }, { ...s, prisonSeasons: 1 }]) {
      expect(playCareerQualifier(blocked, 0, 'balance')).toBe(blocked);
    }
  });
});

describe('2019 European visiting scorers', () => {
  it('keeps all six complete starting XIs for each possible visitor and only one club per ID', () => {
    const clubs = new Set([...historicalGroupVisitors(2019, 2)!, ...leaguePathVisitors(2019), 'LASK', 'PSV', 'Rosenborg']);
    expect(new Set(EUROPEAN_STARTERS_2019.keys())).toEqual(clubs);
    expect(clubs.size).toBe(21);
    const starters = [...EUROPEAN_STARTERS_2019.values()].flat();
    expect(starters).toHaveLength(363);
    expect(new Set(starters.map(([id]) => id)).size).toBe(363);
    expect(starters.every(([id, name, starts]) => id > 0 && name.trim() === name && /^[GDMA-]{6}$/.test(starts))).toBe(true);
    expect(starters.filter(([, , , winter]) => winter)).toHaveLength(294);
    for (const club of clubs) {
      const rows = EUROPEAN_STARTERS_2019.get(club)!;
      for (let day = 0; day < 6; day++) {
        expect(rows.filter(([, , starts]) => starts[day] !== '-')).toHaveLength(11);
        expect(rows.filter(([, , starts]) => starts[day] === 'G')).toHaveLength(1);
        const eligible = visitorScorers2019(club, day);
        expect(new Set(eligible.map(p => p.name)).size).toBe(eligible.length);
        for (const player of eligible) {
          const starts = rows.find(([id]) => id === player.id)![2];
          expect(starts.slice(0, day + 1).split('').reverse().find(line => line !== '-')).toBe(player.line[0]);
        }
      }
    }
  });

  it('reads the most recent known position, including gaps, without anticipating a later debut', () => {
    const role = (day: number) => visitorScorers2019('Galatasaray', day).find(p => p.id === 101283)?.line;
    expect([0, 1, 2, 3].map(role)).toEqual(['DEF', 'MID', 'MID', 'DEF']);
    const played = (day: number) => visitorScorers2019('Ajax', day).some(p => p.name === 'Perr Schuurs');
    expect([3, 4, 5].map(played)).toEqual([false, true, true]);
    for (const day of [-1, 6, NaN, 3.5]) expect(visitorScorers2019('Ajax', day)).toEqual([]);
    expect(visitorScorers2019('Ajax', 4).some(p => p.name === 'André Onana')).toBe(false);
    expect(visitorScorers2019('Real Madrid', 0)).toEqual([]);
  });

  it('excludes winter departures and unconfirmed names from simulated knockout goals', () => {
    const players = (club: string, day: number | 'knockout') => visitorScorers2019(club, day).map(p => p.name);
    for (const [club, name] of [['RB Salzburg', 'Erling Haaland'], ['RB Salzburg', 'Takumi Minamino'],
      ['Slavia Prague', 'Tomáš Souček'], ['Dinamo Zagreb', 'Dani Olmo'], ['PSV', 'Steven Bergwijn']]) {
      expect(players(club, 5)).toContain(name);
      expect(players(club, 'knockout')).not.toContain(name);
    }
    expect(players('Zenit', 'knockout')).toContain('Sardar Azmoun');
    for (const club of EUROPEAN_STARTERS_2019.keys()) {
      const before = players(club, 5);
      expect(players(club, 'knockout').every(name => before.includes(name))).toBe(true);
    }
  });
});

describe('2019-20 Lisbon finish', () => {
  it('counts one scoring chance per rival and match, excluding the player’s own route', () => {
    const groups = firstStageShape(2019, true);
    for (const edition of [undefined, 1] as const) {
      // Zero produces one random draw per Poisson sample. The scoring model
      // visits both teams once per game except for the player’s own appearances.
      const draw = vi.fn(() => 0);
      const length = (r: string) => isLisbonRound(edition, 2019, r) ? 1 : 2;
      leadingUclRivalGoals(groups, length, 6, edition ? 5 : 7, draw);
      expect(draw).toHaveBeenCalledTimes(edition ? 2 * (96 + 23) - 11 : 2 * (96 + 29) - 13);
    }
    expect(isLisbonRound(1, 2019, 'R16')).toBe(false);
    expect(isLisbonRound(1, 2018, 'SF')).toBe(false);
    expect(isLisbonRound(1, 2020, 'QF')).toBe(false);
  });

  it.each([undefined, 1] as const)('persists the right fixture list and report for rules %s', edition => {
    const prior = player(2019, 'Lisbon', 2);
    const base: CareerState = { ...prior, europeanAccess: 2, europeanKnockoutRules: edition, overall: 88,
      currentClub: 'Lyon', currentClubTier: 1, seasons: [{ ...prior.seasons[0], club: 'Lyon' }] };
    const seed = edition ? 10 : 5;
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('Lisbon19|' + seed));
    const season = { ...base.seasons[0], year: 2019 };
    const run = { ...simulateUCL(base, season), seasonYear: 2019, club: 'Lyon' };
    expect(run.matches.at(-1)?.round).toBe('Final');
    expect(run.matches.map(m => m.round + m.leg)).toEqual(edition
      ? ['R161','R162','QF1','SF1','Final1']
      : ['R161','R162','QF1','QF2','SF1','SF2','Final1']);
    const saved = reopen({ ...base, lastUCLResult: run, seasons: [...base.seasons, { ...season, clubCupRun: run }] });
    expect(saved.lastUCLResult?.matches).toEqual(run.matches);
    const raw = JSON.stringify(saved);
    render(<ClubCupReport career={saved} />);
    expect(!!screen.queryByText(/one match in Lisbon/)).toBe(!!edition);
    expect(!!screen.queryByText('QF L2')).toBe(!edition);
    expect(!!screen.queryByText('SF L2')).toBe(!edition);
    expect(JSON.stringify(saved)).toBe(raw);
  });
});

describe('Historical Champions League club coefficients', () => {
  it('matches the saved player campaign and leaves the record intact when opening details', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('coefficient group'));
    const s = player(2021, 'Campaign', 2);
    const result = reopen(advanceProSeason(s, FALLBACK_CLUBS));
    const run = result.lastUCLResult!;
    const before = JSON.stringify(result);
    const report = playerClubPoints(run)!;
    const games = [...run.firstStage!.stages[0].games, ...run.matches];
    expect(report.games).toEqual(games.length);
    expect(report.earned).toEqual(games.reduce((total, game) =>
      total + (game.goalsFor === game.goalsAgainst ? 1 : game.goalsFor > game.goalsAgainst ? 2 : 0), 0));
    const reached = new Set(run.matches.map(game => game.round));
    expect(report.bonus).toBe(4 + (reached.size ? reached.size + 4 : 0));
    expect(report.total).toBe(report.bonus + report.earned);
    const { container } = render(<ClubCupReport career={result} />);
    fireEvent.click(screen.getByText(/Club coefficient points/));
    expect(container.textContent).toContain(report.total + ' points');
    expect(JSON.stringify(result)).toEqual(before);
    expect(playerClubPoints({ ...run, seasonYear: 2024 })).toBeNull();
    expect(playerClubPoints({ ...run, club: 'Rennes' })).toBeNull();
    const broken = structuredClone(run);
    broken.firstStage!.stages[0].games[0].goalsAgainst = -1;
    expect(playerClubPoints(broken)).toBeNull();
  });

  it('uses a drawn score when a shootout decides the winner', () => {
    const s = player(2023, 'Final', 2);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('coefficient-final'));
    const run = simulateUCL(s, { ...s.seasons[0], year: 2023 });
    const stage = run.firstStage!.stages[0];
    const matches = ['R16', 'QF', 'SF', 'Final'].flatMap(round =>
      Array.from({ length: round === 'Final' ? 1 : 2 }, (_, i) => ({ opponent: 'Rival ' + round,
        round, leg: i + 1, home: !i, goalsFor: 1, goalsAgainst: 1, won: true, playerGoals: 0,
        ...(i || round === 'Final' ? { decidedBy: 'penalties' as const, pensFor: 5, pensAgainst: 3 } : {}) })));
    const profile = { ...run, matches, result: 'Winner', seasonYear: 2023, club: 'Lille',
      firstStage: { ...run.firstStage!, through: true, stages: [{ ...stage, position: 1 }] } };
    const row = playerClubPoints(profile)!;
    expect(row.bonus).toBe(12);
    expect(row.stages.slice(1).map(r => r.earned)).toEqual([2,2,2,1]);
    expect(playerClubPoints({ ...profile, matches: matches.slice(0, -1) })).toBeNull();
  });

  it('chooses a club on the competition screen without writing a match result', () => {
    const row = { club: 'Lille', total: 6, earned: 2, bonus: 4, games: 1,
      stages: [{ stage: 'md' as const, games: 1, wins: 1, draws: 0, earned: 2, bonus: 4 }] };
    const other = { ...row, club: 'PSV', total: 4, earned: 0, stages: [{ ...row.stages[0], earned: 0, wins: 0 }] };
    render(<EuropeanPointsCard rows={[row, other]} club="Lille" />);
    fireEvent.click(screen.getByText('Club coefficient points · 6'));
    expect(screen.getByText('6 pts')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Check a club'), { target: { value: 'PSV' } });
    expect(screen.getByText('4 pts')).toBeTruthy();
    expect(row.total).toBe(6);
  });
});
