import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { callLeaguePath, leaguePathView, openGermanQualifier, validLeaguePath } from '@/lib/soccerEuropeanQualifying';
import { clubCupEntry, currentCupClub, entryReason, playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { ClubCupReport } from '@/components/soccer-career/ClubCupReport';
import { OfferCupRoute, TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import { FALLBACK_CLUBS, initCareer, repairCareer, simulateUCL, acceptOffer, advanceProSeason,
  advanceYouthYear, canOfferContinentalFinal, type CareerState } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { keyedRng } from '@/lib/keyedRng';
import { clubKeyOf } from '@/data/clubRivalries';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';
import { historicalBundesligaMembers } from '@/lib/soccerCareerHistoricalBundesliga';
import { openPlayedLeague, playedLeagueView } from '@/lib/soccerCareerPlayedLeague';

afterEach(() => { vi.restoreAllMocks(); cleanup(); });

const slots = [
  ['Osasuna', true], ['Dinamo Zagreb', true], ['Atlético Madrid', true], ['Timișoara', false],
  ['Sampdoria', true], ['FC Zürich', true], ['Dynamo Kyiv', true], ['PAOK', true],
  ['Copenhagen', false], ['Lazio', false], ['Young Boys', false], ['Liverpool', true],
] as const;

function season(year: number, seed = 11): CareerState {
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const club = 'Dortmund';
  const prior = year - 1;
  const state = initCareer('Max Wolf', 'Germany', 'ST', year < 2011 ? '2005-09' : '2010-14', stats, 81,
    prior - 2, FALLBACK_CLUBS, null, 90, null, null, club);
  const field = historicalBundesligaMembers(prior, club)!;
  const order = field.filter(name => name !== club);
  const rank = year < 2012 ? 3 : 4;
  order.splice(rank - 1, 0, club);
  const league = openPlayedLeague({ league: 'Bundesliga', year: prior, seed, club,
    members: field.map(name => ({ club: name, strength: 63 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => order.indexOf(home) < order.indexOf(away) ? [1, 0] : [0, 1]);
    const own = matches.findIndex(m => m.home === club || m.away === club);
    return { scores, appearance: null, goals: [{ minute: 53, side: scores[own][0] ? 'home' : 'away' }] };
  });
  return { ...state, phase: 'playing', age: 23, historicalBundesliga: 1, historicalLeagueFields: 1, europeanAccess: 2,
    currentLeague: 'Bundesliga', currentClubTier: 1, currentClub: club, currentClubCountry: 'Germany', contractYearsLeft: 3,
    seasons: [{ ...cupSeason, type: 'playing', year: prior, club, clubCountry: 'Germany', leagueTitle: false, leagueSize: 18,
      leagueFinish: rank, playedLeague: league }] };
}
function reload(career: CareerState) {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(career, 1)) as CareerState);
}

it.each(slots.map(([team, first], i) => [2006 + i, team, first] as const))(
  'keeps %i qualifying separate from the league and groups against %s', (year, rival, first) => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('german|' + year));
    const start = season(year);
    const entry = (s: CareerState) => clubCupEntry(s, year, currentCupClub(s));
    expect(entry({ ...start, historicalBundesliga: undefined }).path).toBeUndefined();
    expect(entryReason(entry(start), 1)).toContain('One qualifying tie');
    const initial = entry(start).path!;
    const before = leaguePathView(initial);
    const expected = first ? ['Dortmund', rival] : [rival, 'Dortmund'];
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

it('rejects invalid clubs, altered editions, stale calls, exempt German teams and wrong seasons', () => {
  const path = openGermanQualifier(2017, 'Dortmund', 'A');
  expect(validLeaguePath({ ...path, german: undefined })).toBe(false);
  expect(validLeaguePath({ ...path, club: 'Liverpool' })).toBe(false);
  expect(validLeaguePath({ ...path, year: 2018 })).toBe(false);
  expect(validLeaguePath({ ...path, exempt: path.club })).toBe(false);
  expect(validLeaguePath({ ...path, calls: ['attack', 'contain', 'balance'] })).toBe(false);
  expect(validLeaguePath(path, openGermanQualifier(2017, 'Dortmund', 'B'))).toBe(false);
  expect(callLeaguePath(path, 1, 'attack')).toBeNull();
  const state = season(2017);
  const initial = clubCupEntry(state, 2017, currentCupClub(state));
  expect(clubCupEntry({ ...state, qualifyingPath: callLeaguePath(path, 0, 'contain')! }, 2017, currentCupClub(state))).toEqual(initial);
});

it('shows the right stage, venue and rules and saves only the selected leg', () => {
  let path = openGermanQualifier(2008, 'Dortmund', 'C');
  const { rerender } = render(<LeaguePathCard path={path} />);
  expect(screen.getByText(/Third qualifying round · Leg 1/)).toBeVisible();
  path = openGermanQualifier(2015, 'Dortmund', 'D');
  const play = () => { path = callLeaguePath(path, 0, 'attack')!; };
  rerender(<LeaguePathCard path={path} onPlay={play} />);
  expect(screen.getByText('Away at Lazio')).toBeVisible();
  expect(screen.getByText(/Playoff · Leg 1/)).toBeVisible();
  fireEvent.click(screen.getByText('Push forward'));
  fireEvent.click(screen.getByText('Play leg 1'));
  rerender(<LeaguePathCard path={path} onPlay={play} />);
  expect(screen.getByText('Home to Lazio')).toBeVisible();
  expect(screen.getByText(/Playoff · Leg 2/)).toBeVisible();
  expect(screen.getByText(/Away goals break a tie/)).toBeVisible();
  expect(screen.queryByText(/France’s third/)).toBeNull();
  expect(path.calls).toEqual(['attack']);
});

const germanStarts = [
  [2022, ['Bayern Munich', 'Dortmund', 'Frankfurt', 'Leipzig', 'Leverkusen']],
  [2023, ['Bayern Munich', 'Dortmund', 'Leipzig', 'Union Berlin']],
  [2024, ['Bayern Munich', 'Dortmund', 'Leipzig', 'Leverkusen', 'Stuttgart']],
  [2025, ['Bayern Munich', 'Dortmund', 'Frankfurt', 'Leverkusen']],
] as const;

// Use the career's own academy offers and contracts. These are the creation
// flags the historical entry test also checks at the real start screen.
function graduate(year: number, club: string) {
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  vi.spyOn(Date, 'now').mockReturnValue(1639145249445);
  const random = vi.spyOn(Math, 'random');
  const seed = (n: number) => random.mockImplementation(() =>
    (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296);
  seed(2311597295);
  const state = initCareer('Jo Fields', 'Germany', 'ST', '2020-24', stats, 81,
    year - 2, FALLBACK_CLUBS, null, 88, null, null, club);
  seed(12309);
  const offers = reload(advanceYouthYear({
    ...state, growthCurveVersion: 1, historicalLeagueFields: 1, historicalBundesliga: 1,
    germanOpeningEntry: 1, ...(year <= 2024 && { europeanAccess: 2 as const }),
  }, FALLBACK_CLUBS));
  const offer = offers.pendingOffers.find(o => o.club.name === club)!;
  seed(12310);
  const signed = reload(acceptOffer(offers, offer));
  expect(signed.currentClub).toBe(club);
  expect(signed.seasons.at(-1)).toMatchObject({ year: year - 1, type: 'youth' });
  return { offers, offer, signed, seed };
}

it.each(germanStarts)('uses the %i field on graduation regardless of club tier', (year, expected) => {
  const { offers } = graduate(year, 'Dortmund');
  const teams = historicalBundesligaMembers(year, 'Bayern Munich')!;
  expect(teams).toHaveLength(18);
  for (const tier of [1, 4]) {
    const admitted = teams.filter(name => {
      const entry = clubCupEntry(offers, year, { name, tier, country: 'Germany', league: 'Bundesliga' });
      expect(entry.reason).toBe('opening');
      expect(entry.status).not.toBe('draw');
      return entry.status === 'in';
    });
    expect(admitted.sort()).toEqual(expected);
  }
});

it.each([
  [2022, 'Frankfurt', true], [2023, 'Leverkusen', false], [2024, 'Leverkusen', true],
  [2024, 'Stuttgart', true], [2025, 'Stuttgart', false], [2025, 'Leipzig', false],
  [2025, 'Frankfurt', true],
] as const)('agrees on the offer, outlook and saved cup report for %i %s', (year, club, qualified) => {
  const { offers, offer, signed, seed } = graduate(year, club);
  const label = qualified ? 'Qualified' : 'No place';
  const note = qualified ? 'This club qualified before your first pro season.'
    : 'This club missed out before your first pro season.';
  const { rerender } = render(<OfferCupRoute career={offers} club={offer.club} />);
  expect(screen.getByText(label)).toBeVisible();
  expect(screen.getByText(note)).toBeVisible();
  rerender(<TournamentRoutes career={signed} />);
  expect(screen.getByText(note)).toBeVisible();
  expect(canOfferContinentalFinal(signed)).toBe(qualified);
  seed(1388345438);
  const done = reload(advanceProSeason(signed, FALLBACK_CLUBS, true));
  expect(done.lastUCLResult).toMatchObject({ qualified, seasonYear: year, club });
  const season = done.seasons.at(-1)!;
  expect(!!season.clubCupRun).toBe(qualified);
  rerender(<ClubCupReport career={done} />);
  const report = screen.getByRole('region', { name: 'Continental cup result' });
  expect(report).toHaveTextContent(club);
  expect(report).toHaveTextContent('Champions League');
  if (!qualified) expect(report).toHaveTextContent(note);
  expect(report).not.toHaveTextContent(/simulated qualification|Tier /);
});

it('keeps the old entry decision without a new start, an exact season or a known German club', () => {
  const { signed } = graduate(2024, 'Leverkusen');
  const club = currentCupClub(signed);
  const old = reload({ ...signed, germanOpeningEntry: undefined });
  expect(clubCupEntry(old, 2024, club)).toMatchObject({ reason: 'tier', status: 'out' });
  expect(clubCupEntry(old, 2024, { ...club, tier: 2 })).toMatchObject({ reason: 'draw', status: 'draw' });
  expect(clubCupEntry(signed, 2024, { ...club, name: 'Bayer Leverkusen' }).status).toBe('in');
  expect(clubCupEntry(signed, 2025, club).reason).toBe('tier');
  expect(clubCupEntry(signed, 2024, { ...club, country: 'France' }).reason).toBe('tier');
  expect(clubCupEntry(signed, 2024, { ...club, name: 'Unknown' }).reason).toBe('tier');
  expect(clubCupEntry({ ...signed, seasons: [cupSeason, ...signed.seasons] }, 2024, club).reason).toBe('tier');
  expect(clubCupEntry({ ...signed, historicalBundesliga: undefined }, 2024, club).reason).toBe('tier');
});

it.each([[2023, 5], [2024, 4], [2025, 4]])('uses the last qualifying place in the %i quick season only for its own club', (year, places) => {
  const { signed } = graduate(year, 'Leipzig');
  const club = currentCupClub(signed);
  const row = { ...cupSeason, year, club: club.name, clubCountry: 'Germany', clubTier: 2, leagueFinish: places, leagueSize: 18 };
  const career = { ...signed, seasons: [...signed.seasons, row] };
  expect(clubCupEntry(career, year + 1, club)).toMatchObject({ status: 'in', reason: 'table', rank: places, places });
  for (const change of [{ leagueFinish: places + 1 }, { leagueSize: 17 }, { leagueTitle: true }, { leagueFinish: 19 }]) {
    const altered = { ...signed, seasons: [...signed.seasons, { ...row, ...change }] };
    expect(clubCupEntry(altered, year + 1, club).status).toBe(change.leagueFinish === places + 1 ? 'out' : 'draw');
  }
  expect(clubCupEntry(career, year + 1, { ...club, name: 'Dortmund' }).reason).toBe('draw');
  expect(clubCupEntry({ ...career, germanOpeningEntry: undefined }, year + 1, club).reason).toBe('draw');
});

it('keeps a completed table authoritative over the historical field and quick finish', () => {
  const career = { ...season(2025), germanOpeningEntry: 1 as const };
  const club = currentCupClub(career);
  const members = historicalBundesligaMembers(2024, 'Dortmund')!.filter(name => name !== 'Dortmund');
  // The fixture puts Dortmund fourth. The fifth club is outside the cutoff.
  const fourth = clubCupEntry(career, 2025, club);
  expect(fourth).toMatchObject({ reason: 'table', rank: 4, status: 'in' });
  expect(clubCupEntry(career, 2025, { ...club, name: members[3] })).toMatchObject({ reason: 'table', rank: 5, status: 'out' });
});
