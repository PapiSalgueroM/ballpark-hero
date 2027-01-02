import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { callLeaguePath, leaguePathView, openSpanishQualifier, qualifyingLegDate, validLeaguePath } from '@/lib/soccerEuropeanQualifying';
import { clubCupEntry, currentCupClub, entryReason, playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { savedSeasonCompetitions, savedQualifyingTie } from '@/lib/soccerSeasonCompetitions';
import { runningAggregate, savedCupReplay, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { advanceProSeason, FALLBACK_CLUBS, initCareer, repairCareer, simulateUCL, type CareerState } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { keyedRng } from '@/lib/keyedRng';
import { clubKeyOf } from '@/data/clubRivalries';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';
import { historicalLaLigaMembers } from '@/lib/soccerCareerHistoricalLaLiga';
import { openPlayedLeague, playedLeagueView } from '@/lib/soccerCareerPlayedLeague';

afterEach(() => { vi.restoreAllMocks(); cleanup(); });

const slots = [
  [2006, 3, 'Red Bull Salzburg', false],
  [2006, 4, 'Hamburg', false],
  [2007, 3, 'AEK Athens', true],
  [2007, 4, 'Elfsborg', true],
  [2008, 3, 'Wisła Kraków', true],
  [2008, 4, 'Schalke 04', false],
  [2009, 4, 'Panathinaikos', false],
  [2010, 4, 'Braga', false],
  [2011, 4, 'Odense', false],
  [2012, 4, 'Panathinaikos', true],
  [2013, 4, 'Lyon', false],
  [2014, 4, 'Napoli', false],
  [2015, 4, 'Monaco', true],
  [2016, 4, 'Monaco', true],
  [2017, 4, 'İstanbul Başakşehir', false],
] as const;

function season(year: number, rank: number, club = 'Real Madrid', seed = 11): CareerState {
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const prior = year - 1;
  const state = initCareer('Max Wolf', 'Spain', 'ST', year < 2011 ? '2005-09' : '2010-14', stats, 81,
    prior - 2, FALLBACK_CLUBS, null, 90, null, null, club);
  const field = historicalLaLigaMembers(prior, club)!;
  const order = field.filter(name => name !== club);
  order.splice(rank - 1, 0, club);
  const league = openPlayedLeague({ league: 'La Liga', year: prior, seed, club,
    members: field.map(name => ({ club: name, strength: 63 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => order.indexOf(home) < order.indexOf(away) ? [1, 0] : [0, 1]);
    const own = matches.findIndex(m => m.home === club || m.away === club);
    return { scores, appearance: null, goals: [{ minute: 53, side: scores[own][0] ? 'home' : 'away' }] };
  });
  return { ...state, phase: 'playing', age: 23, historicalLaLiga: 1, historicalLeagueFields: 1, europeanAccess: 2,
    currentLeague: 'La Liga', currentClubTier: 1, currentClub: club, currentClubCountry: 'Spain', contractYearsLeft: 3,
    seasons: [{ ...cupSeason, type: 'playing', year: prior, club, clubCountry: 'Spain', leagueTitle: rank === 1, leagueSize: 20,
      leagueFinish: rank, playedLeague: league }] };
}
function reload(career: CareerState) {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(career, 1)) as CareerState);
}

it.each(slots)(
  'keeps the %i draw for place %i against %s through both saves', (year, rank, rival, first) => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('spain|' + year + '|' + rank));
    const start = season(year, rank);
    const entry = (s: CareerState) => clubCupEntry(s, year, currentCupClub(s));
    expect(entry({ ...start, historicalLaLiga: undefined }).path).toBeUndefined();
    expect(entryReason(entry(start), 1)).toContain('One qualifying tie');
    const initial = entry(start).path!;
    expect(initial.spanish).toBe(rank);
    const before = leaguePathView(initial);
    const expected = first ? ['Real Madrid', rival] : [rival, 'Real Madrid'];
    expect(before.next).toMatchObject({ home: expected[0], away: expected[1], leg: 1 });
    expect(before.rounds[0][0].legs).toHaveLength(0);
    const mid = reload(playCareerQualifier(start, 0, 'attack'));
    expect(playCareerQualifier(mid, 0, 'balance')).toBe(mid);
    const partial = leaguePathView(entry(mid).path!);
    expect(partial.next).toMatchObject({ home: expected[1], away: expected[0], leg: 2 });
    expect(partial.rounds[0][0].legs).toHaveLength(1);
    expect(partial.winners).toEqual([]);
    const end = reload(playCareerQualifier(mid, 1, 'contain'));
    const final = leaguePathView(entry(end).path!);
    expect(final.rounds).toHaveLength(1);
    expect(final.rounds[0][0].legs[0]).toEqual(partial.rounds[0][0].legs[0]);
    expect(final.rounds[0][0].legs).toHaveLength(2);
    expect(playCareerQualifier(end, 2, 'attack')).toBe(end);
    expect(entry(end).status).toBe(final.through ? 'in' : 'out');
    expect(end.seasons[0].playedLeague).toEqual(start.seasons[0].playedLeague);
    const result = simulateUCL(end, { ...end.seasons[0], year });
    expect(result.qualified).toBe(final.through);
    expect(result.qualifying).toEqual(end.qualifyingPath);
    const games = [...(result.firstStage?.stages.flatMap(stage => stage.games) ?? []), ...result.matches];
    expect(games.some(m => clubKeyOf(m.opponent) === clubKeyOf(rival))).toBe(false);
    if (!final.through) {
      expect(result.matches).toEqual([]);
      expect(result.playerGoals).toBe(0);
      expect(result.result).toBe('Qualifying');
    }
  });

it.each(slots)('replays both legs in %i for place %i without rolling new scores', (year, rank, rival, first) => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('spain|' + year + '|' + rank));
  const mid = reload(playCareerQualifier(season(year, rank), 0, 'attack'));
  const end = reload(playCareerQualifier(mid, 1, 'contain'));
  const final = leaguePathView(end.qualifyingPath!);
  const closed = reload(advanceProSeason(end, FALLBACK_CLUBS));
  const row = closed.seasons.at(-1)!;
  const raw = JSON.stringify(closed);
  const draws = random.mock.calls.length;
  const cup = savedSeasonCompetitions(closed, row).find(c => c.id === 'qualifying')!;
  expect(cup.result).toBe(final.through ? 'Through' : 'Out');
  expect(cup.matches).toHaveLength(2);
  const tie = final.rounds[0][0];
  cup.matches.forEach((match, i) => {
    const home = i === 0 ? first : !first;
    expect(match).toMatchObject({ home, opponent: rival });
    expect(match).not.toHaveProperty('playerAssists');
    expect([match.playerGoals, match.qualifyingDay, match.germanMatchday]).toEqual(Array(3).fill(undefined));
    const leg = tie.legs[i];
    const side = Number(!home);
    const goals = (n: number) => leg.goals[n] + (leg.extra?.[n] ?? 0);
    expect([match.goalsFor, match.goalsAgainst]).toEqual([goals(side), goals(1 - side)]);
    const { steps, returnLeg } = savedCupReplay(closed, row, cup, i);
    expect(steps).toEqual(savedCupSteps(closed, row, cup, i));
    expect(steps[i]).toEqual({ label: '90 minutes', score: [leg.goals[side], leg.goals[1 - side]] });
    expect(runningAggregate(steps, returnLeg, 0)).toBeNull();
    if (i === 1) {
      expect(steps[0].score).toEqual([cup.matches[0].goalsFor, cup.matches[0].goalsAgainst]);
      expect(runningAggregate(steps, returnLeg, steps.length - 1)).toEqual(first ? tie.aggregate : [...tie.aggregate].reverse());
    }
  });
  expect(JSON.stringify(closed)).toBe(raw);
  expect(random.mock.calls.length).toBe(draws);
});

it('requires the earned place, both decisions and matching year, club and verdict', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('spain|2007|3'));
  const mid = reload(playCareerQualifier(season(2007, 3), 0, 'attack'));
  const end = reload(playCareerQualifier(mid, 1, 'contain'));
  const closed = reload(advanceProSeason(end, FALLBACK_CLUBS));
  const row = closed.seasons.at(-1)!;
  const run = row.clubCupRun!;
  const path = run.qualifying!;
  const cup = savedSeasonCompetitions(closed, row).find(c => c.id === 'qualifying')!;
  expect(cup.matches).toHaveLength(2);
  expect(savedQualifyingTie({ ...closed, seasons: [row] }, row)).toBeUndefined();
  expect(savedQualifyingTie({ ...closed, seasons: season(2007, 4).seasons }, row)).toBeUndefined();
  for (const change of [
    { qualifying: undefined }, { qualifying: mid.qualifyingPath },
    { qualifying: { ...path, seed: path.seed + 1 } }, { qualifying: { ...path, year: 2008 } },
    { club: 'Barcelona' }, { seasonYear: 2008 }, { qualified: !run.qualified },
  ]) {
    const bad = { ...row, clubCupRun: { ...run, ...change } };
    expect(savedQualifyingTie(closed, bad)).toBeUndefined();
    expect(savedCupSteps(closed, bad, cup, 1)).toEqual([]);
  }
  const injured = { ...row, apps: 0, injurySevere: true, clubCupRun: undefined, playedSpanishQualifier: path };
  expect(savedQualifyingTie({ ...closed, qualifyingPath: undefined }, injured)?.path).toEqual(path);
  const old = { ...injured, playedSpanishQualifier: undefined };
  expect(savedQualifyingTie({ ...closed, qualifyingPath: path }, old)?.path).toEqual(path);
  expect(savedQualifyingTie({ ...closed, qualifyingPath: undefined }, old)).toBeUndefined();
});

it.each([
  [2006, 2, 'in'], [2006, 5, 'out'], [2009, 3, 'in'], [2017, 5, 'out'], [2018, 4, 'in'],
  [2020, 5, 'out'], [2024, 5, 'out'], [2025, 5, 'in'], [2026, 5, 'in'], [2026, 6, 'out'],
] as const)('uses the %i entry cutoff at position %i', (year, rank, status) => {
  const state = season(year, rank);
  expect(clubCupEntry(state, year, currentCupClub(state))).toMatchObject({ status, rank, league: 'La Liga' });
});

it.each([[2015, 'Sevilla'], [2016, 'Sevilla'], [2018, 'Atletico Madrid'], [2020, 'Sevilla'],
  [2021, 'Villarreal'], [2023, 'Sevilla']] as const)('keeps the %i Europa League place with %s', (year, club) => {
  const state = season(year, 8, club);
  expect(clubCupEntry(state, year, currentCupClub(state))).toMatchObject({ status: 'in', reason: 'europa' });
  const transfer = { ...state, currentClub: 'Barcelona' };
  expect(clubCupEntry(transfer, year, currentCupClub(transfer)).reason).not.toBe('europa');
});

it('separates the two qualifying places across a transfer and rejects inconsistent draws', () => {
  const start = season(2007, 3);
  const mid = reload(playCareerQualifier(start, 0, 'attack'));
  const path = mid.qualifyingPath!;
  expect(path.spanish).toBe(3);
  expect(validLeaguePath({ ...path, year: 2009 })).toBe(false);
  expect(validLeaguePath({ ...path, german: 1 })).toBe(false);
  expect(validLeaguePath({ ...path, exempt: path.club })).toBe(false);
  expect(validLeaguePath({ ...path, calls: ['contain', 'contain', 'contain'] })).toBe(false);
  expect(validLeaguePath(path, openSpanishQualifier(2007, 'Real Madrid', 'other', 3))).toBe(false);
  expect(validLeaguePath(path, { ...path, spanish: 4 })).toBe(false);
  const fourth = playedLeagueView(mid.seasons[0].playedLeague!)!.table[3].club;
  const moved = { ...mid, currentClub: fourth };
  const draw = clubCupEntry(moved, 2007, currentCupClub(moved)).path!;
  expect(draw).toMatchObject({ club: fourth, calls: [], spanish: 4 });
  expect(leaguePathView(draw).next).toMatchObject({ home: fourth, away: 'Elfsborg' });
  expect(callLeaguePath(draw, 1, 'contain')).toBeNull();
});

it('keeps the Athens postponement separate from the fourth-place draw in the same summer', () => {
  const third = openSpanishQualifier(2007, 'Real Madrid', 'season', 3);
  const fourth = openSpanishQualifier(2007, 'Real Madrid', 'season', 4);
  expect([1, 2].map(i => qualifyingLegDate(third, i))).toEqual(['15 Aug 2007', '3 Sep 2007']);
  expect([1, 2].map(i => qualifyingLegDate(fourth, i))).toEqual(['14 Aug 2007', '29 Aug 2007']);
  expect(qualifyingLegDate(third, 0)).toBeUndefined();
  expect(qualifyingLegDate(third, 3)).toBeUndefined();
  expect(qualifyingLegDate({ ...third, year: 2018 }, 1)).toBeUndefined();
  const { rerender } = render(<LeaguePathCard path={third} />);
  expect(screen.getByText('15 Aug 2007')).toBeVisible();
  expect(screen.queryByText('3 Sep 2007')).toBeNull();
  rerender(<LeaguePathCard path={callLeaguePath(third, 0, 'attack')!} />);
  expect(screen.getByText('3 Sep 2007')).toBeVisible();
});

it('shows the right qualifying round, opponent, venue and remaining leg', () => {
  const early = openSpanishQualifier(2008, 'Real Madrid', 'early', 3);
  const { rerender } = render(<LeaguePathCard path={early} />);
  expect(screen.getByText(/Third qualifying round · Leg 1/)).toBeVisible();
  expect(screen.getByText('Home to Wisła Kraków')).toBeVisible();
  expect(screen.getByText('13 Aug 2008')).toBeVisible();
  const later = openSpanishQualifier(2009, 'Real Madrid', 'later', 4);
  const play = vi.fn();
  rerender(<LeaguePathCard path={later} onPlay={play} />);
  expect(screen.getByText(/Playoff · Leg 1/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play leg 1' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Push forward' }));
  fireEvent.click(screen.getByRole('button', { name: 'Play leg 1' }));
  expect(play).toHaveBeenCalledWith('attack');
  rerender(<LeaguePathCard path={callLeaguePath(later, 0, 'attack')!} onPlay={play} />);
  expect(screen.getByText('Home to Panathinaikos')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play leg 2' })).toBeDisabled();
});
