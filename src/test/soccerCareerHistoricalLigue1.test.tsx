import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague as readPending, survivalMatchView, type PlayedCareerAction, type CareerState,
} from '@/lib/soccerCareerEngine';
import { historicalLigue1Members, historicalLigue1Strength } from '@/lib/soccerCareerHistoricalLigue1';
import { ballotSchedule } from '@/lib/soccerBallotSeason';
import { clubCupEntry, entryReason } from '@/lib/soccerCareerCupEntry';
import { formatForSeason, playedMatchdays } from '@/lib/soccerCareerPlayedFormats';
import { openPlayedLeague, playedLeagueView, readPlayedLeague, replayFrenchTable, advancePlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { frenchOrder } from '@/data/ligue1Seasons';
import reference from './fixtures/french2019.json';
import replay2017 from './fixtures/french2017.json';
import replay2018 from './fixtures/french2018.json';
import replay2020 from './fixtures/french2020.json';
import replay2021 from './fixtures/french2021.json';
import transition from './fixtures/frenchTransition.json';
import replay2024 from './fixtures/french2024.json';
import replay2025 from './fixtures/french2025.json';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function seed(value: number) {
  vi.spyOn(Date, 'now').mockReturnValue(1800000000000);
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
}

function sign(year: number, club = 'PSG', name = 'Jo Fields') {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = year - 2;
  const youth = initCareer(name, 'France', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, club, undefined, club === 'Reims' || (year === 2016 && club === 'Lorient') || (year === 2018 && club === 'Dijon'));
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === club)!;
  seed(12310);
  return { ...acceptOffer(offers, home), historicalLeagueFields: 1, historicalLigue1: 1 } satisfies CareerState;
}

function reload(state: CareerState): CareerState {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  if (!isSoccerCareerSave(saved)) throw Error('French career rejected after a match action');
  return saved as CareerState;
}

it('separates prior strength, field size and the four automatic drops', () => {
  for (let year = 2005; year <= 2025; year++) {
    const members = historicalLigue1Members(year, 'PSG')!;
    const size = year < 2023 ? 20 : 18;
    expect(members).toHaveLength(size);
    expect([...members].sort()).toEqual(members);
    expect(new Set(members).size).toBe(size);
    expect(formatForSeason('Ligue 1', year)).toMatchObject({ clubs: size, relegationPlaces: year < 2016 ? 3 : year === 2022 ? 4 : 2 });
    expect(playedMatchdays('Ligue 1', year, 'PSG')).toBe(year === 2019 ? 27 : year < 2023 ? 38 : 34);
    expect(historicalLigue1Strength(year)(frenchOrder[year - 1][0])).toBe(4.5);
  }
  expect(historicalLigue1Strength(2023, ['Lille', 'Nice'])('Lille')).toBe(4.5);
  expect(historicalLigue1Strength(2023, ['Lille', 'Nice'])('Nice')).toBeCloseTo(4.5 - 3.5 / 19);
  expect(historicalLigue1Strength(2023)('Le Havre')).toBe(1);
  expect(historicalLigue1Members(2019, 'Lens')).toBeNull();
  expect(historicalLigue1Members(2020, 'Lens')).toContain('Lorient');
  expect(historicalLigue1Members(2023, 'Angers')).toBeNull();
  for (const year of [2004, 2026, NaN]) expect(historicalLigue1Members(year, 'PSG')).toBeNull();
});

it.each(['PSG', 'Strasbourg', 'Angers'])('replays every source result for %s and reconstructs the full 2019/20 table', club => {
  const year = 2019;
  const count = club === 'Angers' ? 28 : 27;
  const ledger = openPlayedLeague({ league: 'Ligue 1', year, club, seed: 35,
    members: historicalLigue1Members(year, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(count).fill(null) } })!;
  const start = playedLeagueView(ledger)!;
  expect(start.rounds).toHaveLength(count);
  expect(start.rounds.flatMap(r => r.matches.map(m => [m.date, m.sourceRound, m.home, m.away]))).toEqual(reference.map(g => g.slice(0, 4)));
  expect(start.rounds.every(r => r.matches.every(m => m.homeGoals === null && m.awayGoals === null))).toBe(true);
  let cursor = 0;
  for (const { matches } of start.rounds) {
    const scores = matches.map(() => reference[cursor++].slice(4) as [number, number]);
    const own = matches.findIndex(m => m.home === club || m.away === club);
    const [h, a] = scores[own];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: 10 + i, side: i < h ? 'home' as const : 'away' as const }));
    ledger.rounds.push({ scores, goals, appearance: null });
    if (matches.some(m => m.date === '2020-01-15')) {
      const saved = JSON.parse(JSON.stringify(ledger));
      expect(readPlayedLeague(saved)).toEqual(ledger);
      saved.rounds.at(-1).scores.pop();
      expect(readPlayedLeague(saved)).toBeNull();
    }
  }
  const end = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!;
  expect(end.state).toBe('finished');
  expect(end.table.map(r => r.club)).toEqual(frenchOrder[year]);
  expect(end.table[4]).toMatchObject({ club: 'Nice', points: 41 });
  expect(end.table[4].goalDifference).toBeLessThan(end.table[5].goalDifference);
  expect(end.table[9]).toMatchObject({ club: 'Strasbourg', points: 38, played: 27 });
  expect(end.table[10]).toMatchObject({ club: 'Angers', points: 39, played: 28 });
  expect(end.table[0]).toMatchObject({ club: 'PSG', points: 68, played: 27, goalsFor: 75, goalsAgainst: 24 });
  if (club === 'Strasbourg') {
    render(<PlayedLeagueSeason view={end} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByText('PPG')).toBeInTheDocument();
    expect(screen.getByText('Strasbourg', { selector: 'th[scope="row"]' }).closest('tr')).toHaveTextContent('1.407');
    expect(screen.getByText('Angers', { selector: 'th[scope="row"]' }).closest('tr')).toHaveTextContent('1.393');
    fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: start.rounds.find(r => r.matches.some(m => m.date === '2020-01-15'))!.round } });
    expect(screen.getAllByText(/Rescheduled/)).toHaveLength(3);
  }
});

it.each([2018, 2019, 2020, 2022, 2023, 2025])('signs, plays, saves and reopens the %i PSG season', year => {
  const signed = sign(year);
  expect(careerPlayedDivision({ ...signed, historicalLigue1: undefined }, clubs)).toBeNull();
  expect(careerPlayedDivision(signed, clubs)).toBe('Ligue 1');
  seed(1388345438);
  let state = reload(advanceProSeason(signed, clubs, true, false, false, true));
  const view = () => readPending(state)!;
  expect(readPending({ ...state, historicalLigue1: undefined })).toBeNull();
  const total = year === 2019 ? 27 : year < 2023 ? 38 : 34;
  expect(view()).toMatchObject({ league: 'Ligue 1', year, totalRounds: total });
  const fixture = view().nextOwn!.id;
  state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'kickoff', fixture }));
  expect(view().live?.fixture).toBe(fixture);
  for (let i = 0; i < 4 && view().live?.stop; i++) {
    state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'match-call', id: view().live!.stop!.id, choice: 'fast' }));
  }
  state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'whistle', fixture }));
  expect(view().roundsPlayed).toBe(1);
  let delayed = false;
  for (let i = 0; i < 80; i++) {
    const v = view();
    if (v.state === 'finished') break;
    if (v.nextOwn?.date === '2020-01-15') {
      expect(v.nextOwn).toMatchObject({ home: 'Monaco', away: 'PSG', sourceRound: 15 });
      delayed = true;
    }
    state = reload(advanceCareerPlayedLeague(state, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id }
          : year === 2019 ? { kind: 'round' } : { kind: 'next-decision' }));
  }
  expect(delayed).toBe(year === 2019);
  const final = view();
  expect(final.state).toBe('finished');
  expect(final.rounds.flatMap(r => r.matches)).toHaveLength(year === 2019 ? 279 : year < 2023 ? 380 : 306);
  expect(final.stats.apps).toBeLessThanOrEqual(total);
  expect(final.table.reduce((sum, r) => sum + r.goalDifference, 0)).toBe(0);
  seed(44);
  const done = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
  const row = done.seasons.at(-1)!;
  expect(row.leagueApps).toBe(final.stats.apps);
  expect(row.leagueFinish).toBe(final.ownPlace);
  expect(playedLeagueView(readCareerPlayedLeague(row)!)).toEqual(final);
  const access = (index: number) => clubCupEntry({ ...done, europeanAccess: 2 }, year + 1,
    { name: final.table[index].club, tier: 1, country: 'France', league: 'Ligue 1' });
  if (year === 2019) {
    expect(ballotSchedule(row)).toMatchObject({ start: '11 Aug 2019', end: '29 Feb 2020', apps: final.stats.apps });
    expect(ballotSchedule({ ...row, leagueApps: final.stats.apps + 1 })).toBeUndefined();
    expect(access(2)).toMatchObject({ status: 'in', reason: 'vacancy', rank: 3 });
    expect(access(3).status).toBe('out');
  } else if (year === 2022) {
    expect(access(2)).toMatchObject({ status: 'draw', path: { year: 2023, club: final.table[2].club } });
    expect(entryReason(access(3), 1)).toContain('4 of 20');
  } else if (year === 2023) {
    expect(access(2).status).toBe('in');
    expect(access(3).status).toBe('draw');
    expect(entryReason(access(4), 1)).toContain('5 of 18');
  }
  expect(advanceCareerPlayedLeague(done, clubs, { kind: 'finish' })).toBe(done);
});

it.each(['PSG', 'Marseille', 'Nîmes', 'Lille'])('replays the 2020/21 table in date order from %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2020, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(2020, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const fixtures = draw.rounds.flatMap(r => r.matches);
  expect(fixtures.map(m => [m.date, m.sourceRound, m.home, m.away])).toEqual(replay2020.map(g => g.slice(0, 4)));
  expect(fixtures.every(m => m.homeGoals === null && m.awayGoals === null)).toBe(true);
  expect(fixtures.filter(m => m.rescheduled).map(m => m.sourceRound)).toEqual([2, 1, 1, 1, 8, 9, 20, 11, 21, 22]);
  let cursor = 0;
  for (const { matches } of draw.rounds) {
    const scores = matches.map(() => replay2020[cursor++].slice(4) as [number, number]);
    const [h, a] = scores[matches.findIndex(m => m.home === club || m.away === club)];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: 10 + i, side: i < h ? 'home' as const : 'away' as const }));
    ledger.rounds.push({ scores, goals, appearance: null });
  }
  const final = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!;
  expect(final.state).toBe('finished');
  expect(final.table.map(row => row.club)).toEqual(frenchOrder[2020]);
  expect(final.table[0]).toMatchObject({ points: 83, goalsFor: 64, goalsAgainst: 23 });
  expect(final.table[1]).toMatchObject({ points: 82, goalsFor: 86, goalsAgainst: 28 });
  expect(final.table[17]).toMatchObject({ points: 40, goalsFor: 47, goalsAgainst: 55 });
  expect(readPlayedLeague({ ...ledger, frenchCalendar: undefined })).toBeNull();
  expect(readPlayedLeague({ ...ledger, frenchCalendar: 'ligue-1-v2' })).toBeNull();
  expect(openPlayedLeague({ ...ledger, year: 2021 })).toBeNull();
  expect(openPlayedLeague({ ...ledger, league: 'La Liga' })).toBeNull();
  expect(openPlayedLeague({ ...ledger, members: [...ledger.members].reverse() })).toBeNull();
  ledger.rounds[0].scores.pop();
  expect(readPlayedLeague(ledger)).toBeNull();
});

it('keeps the first three PSG games separate from their original round numbers across saves', () => {
  const signed = sign(2020);
  seed(1388345438);
  let state = reload(advanceProSeason({ ...signed, frenchCalendar2020: 1 }, clubs, true, false, false, true));
  const view = () => readPending(state)!;
  expect(readPending({ ...state, frenchCalendar2020: undefined })).toBeNull();
  expect(view().rounds[0].matches).toHaveLength(17);
  expect(view().nextOwn).toMatchObject({ date: '2020-09-10', sourceRound: 2, home: 'Lens', away: 'PSG', rescheduled: true });
  const { container } = render(<PlayedLeagueSeason view={view()} disabled={false} />);
  expect(screen.getByText('Your game 1')).toBeInTheDocument();
  expect(container.querySelector('time[datetime="2020-09-10"]')?.parentElement).toHaveTextContent('Round 2 · Rescheduled');
  expect(container.querySelector('[data-historical-league]')).toHaveTextContent('real fixtures and simulated scores');
  const next = () => {
    state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'round' }));
    const { pending, defensePending } = view();
    if (pending) state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'goal', id: pending.id, choice: 'fast' }));
    if (defensePending) state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'defense', id: defensePending.id, choice: 'fast' }));
  };
  next();
  expect(view().table.reduce((n, team) => n + team.played, 0)).toBe(34);
  expect(view().rounds.flatMap(r => r.matches).filter(m => m.homeGoals !== null)).toHaveLength(17);
  expect(view().nextOwn).toMatchObject({ date: '2020-09-13', sourceRound: 3, away: 'Marseille' });
  next();
  expect(view().nextOwn).toMatchObject({ date: '2020-09-16', sourceRound: 1, away: 'Metz', rescheduled: true });
  for (let i = 2; i < 38; i++) next();
  expect(view().state).toBe('finished');
  seed(44);
  const row = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' })).seasons.at(-1)!;
  expect(ballotSchedule(row)).toMatchObject({ start: new Date('2020-09-10T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), end: '23 May 2021', apps: row.leagueApps });
  expect(ballotSchedule({ ...row, leagueApps: row.leagueApps! + 1 })).toBeUndefined();
  seed(1388345438);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2020: 1 })).toBeNull();
});

it('uses the same calendar slots with an unaccented French club name', () => {
  const club = 'Saint-Etienne';
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2020, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(2020, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  expect(playedLeagueView(ledger)?.nextOwn).toMatchObject({ date: '2020-08-30', home: club, away: 'Lorient' });
});

it.each(['Nice', 'Lyon', 'Marseille', 'PSG'])('settles each 2021/22 ruling once, through the last match date for %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2021, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(2021, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const fixtures = draw.rounds.flatMap(r => r.matches);
  expect(fixtures.map(m => [m.date, m.sourceRound, m.home, m.away])).toEqual(replay2021.map(g => g.slice(0, 4)));
  expect(fixtures.every(m => m.homeGoals === null && m.awayGoals === null)).toBe(true);
  expect(fixtures.filter(m => m.rescheduled).map(m => m.sourceRound)).toEqual([3, 19, 20, 20, 20, 14, 36, 36]);
  expect(fixtures.filter(m => m.away === 'Marseille' && ['Nice', 'Lyon'].includes(m.home)).map(m => m.date))
    .toEqual(['2021-10-27', '2022-02-01']);
  let cursor = 0;
  for (const { matches } of draw.rounds) {
    const scores = matches.map(() => replay2021[cursor++].slice(4) as [number, number]);
    const [h, a] = scores[matches.findIndex(m => m.home === club || m.away === club)];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: 10 + i, side: i < h ? 'home' as const : 'away' as const }));
    ledger.rounds.push({ scores, goals, appearance: null });
    const through = matches.at(-1)!.date!;
    const table = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!.table;
    for (const [team, date] of [['Nice', '2021-09-08'], ['Lyon', '2021-12-08']]) {
      const row = table.find(r => r.club === team)!;
      expect(row.pointDeductionDate).toBe(through >= date ? date : undefined);
      expect(row.points).toBe(row.wins * 3 + row.draws - Number(through >= date));
    }
  }
  const final = playedLeagueView(ledger)!;
  expect(final.table.map(row => row.club)).toEqual(frenchOrder[2021]);
  expect(final.table.filter(row => row.pointDeductionDate).map(r => [r.club, r.points])).toEqual([['Nice', 66], ['Lyon', 61]]);
  expect(final.table[17]).toMatchObject({ club: 'Saint-Étienne', points: 32 });
  expect(final.table.every(row => row.played === 38)).toBe(true);
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2020-v1' })).toBeNull();
  expect(readPlayedLeague({ ...ledger, frenchCalendar: undefined })).toBeNull();
  if (club === 'Nice') {
    const { container } = render(<PlayedLeagueSeason view={final} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    for (const date of ['2021-09-08', '2021-12-08']) {
      expect(container.querySelector('time[datetime="' + date + '"]')?.parentElement).toHaveTextContent('lost 1 point');
    }
  }
});

it('keeps a previous generated 2021/22 schedule separate from the dated schedule, including on an earlier start', () => {
  const signed: CareerState = { ...sign(2021), frenchCalendar2020: 1, frenchSurvival2020: 1, historicalCoupe2020: 1 };
  seed(1388345438);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2021: 1 })).toBeNull();
  seed(1388345438);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2021: 1 }, clubs, true, false, false, true));
  const view = readPending(dated)!;
  expect(view.nextOwn).toMatchObject({ date: '2021-08-07', home: 'Troyes', away: 'PSG', sourceRound: 1 });
  expect(view.hasFrenchPlayoff).toBeUndefined();
  expect(view.table.some(row => row.pointDeductionDate)).toBe(false);
  expect(readPending({ ...dated, frenchCalendar2021: undefined })).toBeNull();
});

it.each(['Lyon', 'Lorient', 'Nantes', 'Auxerre', 'AC Ajaccio'])('replays the 2022/23 table, break and drop line from %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2022, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(2022, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const matches = draw.rounds.flatMap(r => r.matches);
  const matrix = transition['2022-1'] as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  expect(matches).toHaveLength(380);
  expect(matches.every(m => m.homeGoals === null && m.awayGoals === null)).toBe(true);
  expect(matches.filter(m => m.rescheduled).map(m => [m.date, m.sourceRound, m.home, m.away])).toEqual([
    ['2022-09-07', 2, 'Lorient', 'Lyon'],
    ['2023-05-02', 33, 'Toulouse', 'Lens'],
    ['2023-05-03', 33, 'Brest', 'Nantes'],
  ]);
  const own = matches.filter(m => [m.home, m.away].includes(club));
  if (club === 'Lyon' || club === 'Lorient') {
    expect(own.slice(0, 7).map(m => m.sourceRound)).toEqual([1, 3, 4, 5, 6, 2, 7]);
  }
  expect(matches[149].date).toBe('2022-11-13');
  expect(matches[150].date).toBe('2022-12-28');
  expect(matches[379].date).toBe('2023-06-03');
  expect(draw.hasFrenchPlayoff).toBeUndefined();
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2021-v1' })).toBeNull();
  for (const round of draw.rounds) {
    const scores = round.matches.map(m => matrix[index.get(m.home)!][2][index.get(m.away)!]!);
    const [h, a] = scores[round.matches.findIndex(m => m.home === club || m.away === club)];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: 10 + i, side: i < h ? 'home' as const : 'away' as const }));
    ledger.rounds.push({ scores, goals, appearance: null });
    if (ledger.rounds.length === 15 && club === 'Lyon') {
      const mid = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!;
      expect(mid.nextOwn).toMatchObject({ date: '2022-12-28', home: 'Brest', away: 'Lyon', sourceRound: 16 });
      expect(mid.table.filter(t => t.played === 15).map(t => t.club).sort()).toEqual(['Lyon', 'Nice']);
      const { container, unmount } = render(<PlayedLeagueSeason view={mid} disabled={false} />);
      expect(container.querySelector('[data-french-break]')).toHaveTextContent('World Cup break');
      expect(container.querySelector('[data-historical-league]')).toHaveTextContent('The bottom four go down. No playoff.');
      unmount();
    }
  }
  const final = playedLeagueView(ledger)!;
  expect(final.table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, 0]]))
    .toEqual(matrix.map(([team, stats]) => [team, stats]));
  expect(final.table.every(t => !t.pointDeductionDate)).toBe(true);
  expect(final.relegationPlaces).toBe(4);
  expect(final.frenchPlayoff).toBeUndefined();
  expect(final.survivalOffer).toBeUndefined();
  expect(final.table[15]).toMatchObject({ club: 'Nantes', points: 36 });
  expect(final.table[16]).toMatchObject({ club: 'Auxerre', points: 35 });
  if (club === 'Auxerre') {
    const { container } = render(<PlayedLeagueSeason view={final} disabled={false} />);
    expect(container.querySelector('[data-french-break]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    const down = () => Array.from(container.querySelectorAll('[data-french-drop]'), e =>
      e.closest('tr')!.getAttribute('data-played-league-table-club'));
    expect(down()).toEqual(['Auxerre', 'AC Ajaccio', 'Troyes', 'Angers']);
    fireEvent.change(screen.getByLabelText('Sort standings'), { target: { value: 'club' } });
    expect(down()).toEqual(['AC Ajaccio', 'Angers', 'Auxerre', 'Troyes']);
  }
});

it('preserves earlier 2022/23 careers and rejects adding or removing the calendar during play', () => {
  const signed: CareerState = { ...sign(2022), frenchCalendar2021: 1, frenchSurvival2021: 1, historicalCoupe2021: 1 };
  seed(11422);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2022: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2022: 1 }, clubs, true, false, false, true));
  const view = readPending(dated)!;
  expect(view.nextOwn).toMatchObject({ date: '2022-08-06', home: 'Clermont', away: 'PSG', sourceRound: 1 });
  expect(view.coppa).toBeUndefined();
  expect(view.hasFrenchPlayoff).toBeUndefined();
  expect(view.relegationPlaces).toBe(4);
  expect(readPending({ ...dated, frenchCalendar2022: undefined })).toBeNull();
  expect(readPlayedLeague({ ...dated.pendingPlayedLeague!.ledger, frenchCalendar: undefined })).toBeNull();
});

it.each(transition['2023-1'].map(row => String(row[0])))('settles all 306 games of 2023/24 from %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2023, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    frenchPlayoff: 'ligue-1-2023-v1', members: historicalLigue1Members(2023, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const matches = draw.rounds.flatMap(r => r.matches);
  const matrix = transition['2023-1'] as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  expect(draw.rounds).toHaveLength(34);
  expect(matches).toHaveLength(306);
  expect(new Set(matches.map(m => m.home + '|' + m.away)).size).toBe(306);
  expect(matches.every(m => m.homeGoals === null && m.awayGoals === null)).toBe(true);
  expect(matches.filter(m => m.rescheduled).map(m => [m.date, m.sourceRound, m.home, m.away])).toEqual([
    ['2023-11-29', 8, 'Montpellier', 'Clermont'], ['2023-12-06', 10, 'Marseille', 'Lyon'],
    ['2023-12-07', 12, 'Brest', 'Strasbourg'], ['2024-04-24', 29, 'Lorient', 'PSG'],
    ['2024-04-24', 29, 'Marseille', 'Nice'], ['2024-04-24', 29, 'Monaco', 'Lille'],
    ['2024-05-15', 32, 'Nice', 'PSG'], ['2024-05-15', 32, 'Reims', 'Marseille'],
  ]);
  expect(draw.frenchPlayoff).toBeUndefined();
  expect(draw.frenchPlayIns).toBeUndefined();
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2021-v1' })).toBeNull();
  for (const round of draw.rounds) {
    const scores = round.matches.map(m => matrix[index.get(m.home)!][2][index.get(m.away)!]!);
    const [h, a] = scores[round.matches.findIndex(m => m.home === club || m.away === club)];
    const goals = Array.from({ length: h + a }, (_, i) => ({ minute: 10 + i, side: i < h ? 'home' as const : 'away' as const }));
    ledger.rounds.push({ scores, goals, appearance: null });
    if (club === 'Montpellier' && [8, 9, 12, 13].includes(ledger.rounds.length)) {
      const mid = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!;
      const row = mid.table.find(t => t.club === club)!;
      expect(row.played).toBe(ledger.rounds.length);
      expect(row.pointDeductionDate).toBe(row.played === 8 ? undefined : '2023-10-25');
      expect(row.points).toBe(3 * row.wins + row.draws - Number(row.played > 8));
      if (row.played === 12) expect(mid.nextOwn).toMatchObject({ date: '2023-11-29', sourceRound: 8, away: 'Clermont' });
      if (row.played === 13) expect([h, a]).toEqual([1, 1]);
    }
  }
  const final = playedLeagueView(ledger)!;
  expect(final.table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points,
    t.pointDeductionDate ? -1 : 0]])).toEqual(matrix.map(([team, stats]) => [team, stats]));
  // Both had 29 points, -23 and a 4-4 head-to-head. Metz scored three away to Lorient's two.
  expect(final.table.slice(15).map(t => t.club)).toEqual(['Metz', 'Lorient', 'Clermont']);
  expect(final.frenchPlayoff?.second).toBe('Metz');
  expect(final.frenchPlayoff?.first).toBe(final.frenchPlayIns![1].winner);
  expect(final.relegationPlaces).toBe(2);
  if (club === 'Metz') {
    const { container } = render(<PlayedLeagueSeason view={final} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(Array.from(container.querySelectorAll('[data-french-drop]'), e =>
      e.closest('tr')!.getAttribute('data-played-league-table-club'))).toEqual(['Lorient', 'Clermont']);
    expect(container.querySelector('[data-played-league-table-club="Metz"]')).toHaveTextContent('Playoff');
  }
});

it('keeps older 2023 saves on their schedule and locks the playoff and dates once play starts', () => {
  const signed: CareerState = { ...sign(2023), frenchCalendar2022: 1, historicalCoupe2022: 1 };
  seed(11422);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2023: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2023: 1, frenchSurvival2023: 1 }, clubs, true, false, false, true));
  const view = readPending(dated)!;
  expect(view.nextOwn).toMatchObject({ date: '2023-08-12', home: 'PSG', away: 'Lorient', sourceRound: 1 });
  expect(view.hasFrenchPlayoff).toBe(true);
  expect(readPending({ ...dated, frenchCalendar2023: undefined })).toBeNull();
  expect(readPending({ ...dated, frenchSurvival2023: undefined })).toBeNull();
  expect(readPlayedLeague({ ...dated.pendingPlayedLeague!.ledger, frenchCalendar: undefined })).toBeNull();
});

it.each(replay2024.map(row => String(row[0])))('rebuilds 2024/25 with early and delayed kickoffs from %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2024, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    frenchPlayoff: 'ligue-1-2024-v1', members: historicalLigue1Members(2024, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const games = draw.rounds.flatMap(r => r.matches);
  const matrix = replay2024 as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  expect(games).toHaveLength(306);
  expect(new Set(games.map(g => g.home + '|' + g.away)).size).toBe(306);
  expect(games.every(g => g.homeGoals === null && g.awayGoals === null)).toBe(true);
  expect(games.filter(g => g.rescheduled).map(g => [g.date, g.sourceRound, g.home, g.away])).toEqual([
    ['2024-12-18', 16, 'Monaco', 'PSG'], ['2025-04-22', 29, 'Nantes', 'PSG'],
  ]);
  expect(games.find(g => g.home === 'Rennes' && g.away === 'Le Havre')?.date).toBe('2024-10-25');
  expect(games.filter(g => g.home === 'Montpellier' && g.away === 'Saint-Étienne').map(g => g.date)).toEqual(['2025-03-16']);
  expect(draw.frenchPlayoff).toBeUndefined();
  expect(draw.frenchPlayIns).toBeUndefined();
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2023-v1' })).toBeNull();
  const results = draw.rounds.map(round => round.matches.map(g => matrix[index.get(g.home)!][2][index.get(g.away)!]!));
  const table = replayFrenchTable(ledger, results)!;
  expect(table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, 0]]))
    .toEqual(matrix.map(([name, stats]) => [name, stats]));
  expect(table.every(row => !row.pointDeductionDate)).toBe(true);
  expect(table.slice(14).map(t => [t.club, t.points])).toEqual([
    ['Le Havre', 34], ['Reims', 33], ['Saint-Étienne', 30], ['Montpellier', 16],
  ]);
  expect(ledger.rounds).toEqual([]);
  if (club === 'PSG') {
    const december = replayFrenchTable(ledger, results.slice(0, 16))!;
    expect(december.filter(t => t.played === 16).map(t => t.club).sort()).toEqual(['Monaco', 'PSG']);
    expect(december.filter(t => t.played === 15)).toHaveLength(16);
    expect(results.flat().filter(([a]) => a === 8)).toEqual([[8, 0]]);
    expect(replayFrenchTable(ledger, [...results, []])).toBeNull();
    expect(replayFrenchTable(ledger, [results[0].slice(1)])).toBeNull();
    expect(replayFrenchTable(ledger, [results[0].map(() => [-1, 0])])).toBeNull();
    const oversize = { ...ledger, rounds: [{ scores: results[0].map((): [number, number] => [8, 0]),
      appearance: null, goals: Array.from({ length: 8 }, (_, i) => ({ minute: 10 + i, side: 'home' as const })) }] };
    expect(readPlayedLeague(oversize)).toBeNull();
    expect(playedLeagueView(oversize)).toBeNull();
  }
  // Independently play a legal saved season. Simulated results must decide
  // the survival opponent and drop zone even if the actual table differed.
  let active = ledger;
  for (let i = 1; i <= 34; i++) {
    active = advancePlayedLeague(active);
    if (club === 'PSG' && [16, 28, 29].includes(i)) {
      const mid = playedLeagueView(JSON.parse(JSON.stringify(active)))!;
      if (i === 16) {
        expect(mid.table.filter(t => t.played === 16).map(t => t.club).sort()).toEqual(['Monaco', 'PSG']);
        expect(mid.nextOwn?.sourceRound).toBe(17);
      } else if (i === 28) {
        expect(mid.nextOwn).toMatchObject({ date: '2025-04-19', sourceRound: 30, away: 'Le Havre' });
      } else {
        expect(mid.nextOwn).toMatchObject({ date: '2025-04-22', sourceRound: 29, home: 'Nantes', rescheduled: true });
        expect(mid.nextOwn!.homeGoals).toBeNull();
      }
    }
  }
  const final = playedLeagueView(active)!;
  expect(replayFrenchTable(ledger, active.rounds.map(row => row.scores))).toEqual(final.table);
  expect(replayFrenchTable(active, results)).toBeNull();
  expect(final.frenchPlayoff?.second).toBe(final.table[15].club);
  expect(final.frenchPlayoff?.first).toBe(final.frenchPlayIns![1].winner);
  expect(final.relegationPlaces).toBe(2);
  if (club === 'Reims') {
    const { container } = render(<PlayedLeagueSeason view={final} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(Array.from(container.querySelectorAll('[data-french-drop]'), e =>
      e.closest('tr')!.getAttribute('data-played-league-table-club'))).toEqual(final.table.slice(16).map(t => t.club));
    expect(container.querySelector('[data-played-league-place="16"]')).toHaveTextContent('Playoff');
  }
});

it('keeps 2024 saves on the original schedule and refuses mixed calendar and playoff states', () => {
  const signed: CareerState = { ...sign(2024), frenchCalendar2023: 1, historicalCoupe2023: 1, frenchSurvival2023: 1 };
  seed(11422);
  const prior = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(prior)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...prior, frenchCalendar2024: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2024: 1, frenchSurvival2024: 1 }, clubs, true, false, false, true));
  expect(readPending(dated)!.nextOwn).toMatchObject({ date: '2024-08-16', home: 'Le Havre', away: 'PSG' });
  expect(readPending({ ...dated, frenchCalendar2024: undefined })).toBeNull();
  expect(readPending({ ...dated, frenchSurvival2024: undefined })).toBeNull();
});

for (const lorient of [false, true]) it.each([[true, true], [false, true], [true, false], [false, false]])(
  (lorient ? 'Lorient vs Troyes' : 'Reims vs Metz') + ' plays the final between legs (play playoff %s, play final %s)', (legs, final) => {
    const opponent = lorient ? 'Troyes' : 'Metz';
    const signed = lorient
      ? { ...sign(2016, 'Lorient'), playerName: 'Jo 1300', frenchCalendar2016: 1, historicalCoupe2016: 1, frenchSurvival2016: 1 } as const
      : { ...sign(2024, 'Reims', 'Cam Wxba'), frenchCalendar2024: 1, historicalCoupe2024: 1, frenchSurvival2024: 1 } as const;
    seed(lorient ? 1300 : 11422);
    let state = reload(advanceProSeason({ ...signed,
      europeanAccess: 2, frenchOpeningEntry: 1 }, clubs, true, false, false, true));
    const view = () => readPending(state)!;
    const step = (action: PlayedCareerAction) => {
      const next = advanceCareerPlayedLeague(state, clubs, action);
      expect(next).not.toBe(state);
      state = reload(next);
      expect(advanceCareerPlayedLeague(state, clubs, action)).toBe(state);
    };
    for (let turn = 0; turn < 80 && view().state !== 'finished'; turn++) {
      const v = view();
      if (v.coppaMatch?.due) step({ kind: 'coppa', action: { kind: v.coppaMatch.review ? 'continue' : 'sim', fixture: v.coppaMatch.day.fixture } });
      else if (v.pending) step({ kind: 'goal', id: v.pending.id, choice: 'fast' });
      else if (v.defensePending) step({ kind: 'defense', id: v.defensePending.id, choice: 'fast' });
      else if (v.tiebreak) step({ kind: 'tiebreak', id: v.tiebreak.id });
      else {
        const next = advanceCareerPlayedLeague(state, clubs, { kind: 'next-decision' });
        expect(next).not.toBe(state);
        state = reload(next);
      }
    }
    const league = view();
    expect(league.ownPlace).toBe(lorient ? 18 : 16);
    expect(league.frenchPlayoffMoved).toBe(lorient || undefined);
    expect(league.survivalOffer).toMatchObject({ opponent, cupDate: lorient ? '27 May 2017' : '24 May 2025' });
    expect(league.coppaMatch).toMatchObject({ due: false, day: { opponent: 'PSG', ground: 'Saint-Denis' } });
    expect(league.frenchPlayoff).toBeUndefined();
    expect(league.coppa![3][0].result).toBeUndefined();
    const fixture = league.survivalOffer!.fixture;
    const cup = league.coppaMatch!.day.fixture;
    const sim = { kind: 'coppa', action: { kind: 'sim', fixture: cup } } as const;
    const skip = { kind: 'sim-barrage', fixture } as const;
    const start = { kind: 'french-playoff', action: { kind: 'cup-start', fixture } } as const;
    const finish = { kind: 'finish' } as const;
    const blocked = (action: PlayedCareerAction) => expect(advanceCareerPlayedLeague(state, clubs, action)).toBe(state);
    const leg = (round: number) => {
      for (let turn = 0; turn < 9; turn++) {
        const v = survivalMatchView(state)!;
        expect(v.match.round).toBe(round);
        expect(v.match.opponent).toBe(opponent);
        expect(v.playoff.cupNext).toBe(round === 1 ? true : undefined);
        blocked(sim);
        blocked(skip);
        blocked(finish);
        const { stop, fixture: id } = v.match;
        if (stop) step({ kind: 'french-playoff', action: { kind: 'cup-call', id: stop.id, choice: 'fast' } });
        else if (v.extraNeeded) step({ kind: 'french-playoff', action: { kind: 'cup-extra', fixture: id } });
        else if (v.duel && !v.aim) step({ kind: 'french-playoff', action: { kind: 'cup-kick', fixture: id, aim: 'centre' } });
        else {
          step({ kind: 'french-playoff', action: { kind: 'cup-confirm', fixture: id } });
          return;
        }
      }
      throw Error('Playoff did not finish');
    };
    blocked(sim);
    blocked(finish);
    blocked({ ...skip, fixture: 'other' });
    if (legs) { step(start); leg(1); } else step(skip);
    const intermission = view().betweenLegs!;
    expect(intermission).toMatchObject({ opponent, returnDate: lorient ? '30 May' : '29 May', simulated: !legs });
    expect(view().coppaMatch!.due).toBe(true);
    const pending = structuredClone(state);
    if (legs) pending.pendingPlayedLeague!.survivalLive!.home.push('fast');
    else delete pending.pendingPlayedLeague!.simulateBarrage;
    expect(readPending(pending)).toBeNull();
    for (let turn = 0; turn < 10; turn++) {
      blocked(skip);
      blocked(finish);
      blocked(start);
      blocked({ kind: 'french-playoff', action: { kind: 'cup-confirm', fixture: fixture + '-return' } });
      expect(survivalMatchView(state)).toBeNull();
      expect(view().frenchPlayoff).toBeUndefined();
      expect(view().betweenLegs).toEqual(intermission);
      const m = view().coppaMatch!;
      if (m.review) break;
      expect(view().coppa![3][0].result).toBeUndefined();
      const v = m.live;
      const stop = v?.match.stop;
      if (!final) step(sim);
      else if (!v) step({ kind: 'coppa', action: { kind: 'cup-start', fixture: cup } });
      else if (stop) step({ kind: 'coppa', action: { kind: 'cup-call', id: stop.id, choice: 'fast' } });
      else if (v.extraNeeded) step({ kind: 'coppa', action: { kind: 'cup-extra', fixture: cup } });
      else if (v.duel && !v.aim) step({ kind: 'coppa', action: { kind: 'cup-kick', fixture: cup, aim: 'left' } });
      else step({ kind: 'coppa', action: { kind: 'cup-confirm', fixture: cup } });
    }
    expect(view().coppaMatch!.review).toBeTruthy();
    step({ kind: 'coppa', action: { kind: 'continue', fixture: cup } });
    expect(view().table).toEqual(league.table);
    expect(view().survivalOffer).toBeUndefined();
    blocked(start);
    if (legs) {
      expect(survivalMatchView(state)!.playoff.firstLeg).toEqual(intermission.firstLeg);
      leg(2);
    } else step(finish);
    const season = state.seasons.at(-1)!;
    const archive = playedLeagueView(readCareerPlayedLeague(season)!)!;
    expect(archive.table).toEqual(league.table);
    expect(archive.frenchPlayoff!.leg1).toEqual([...intermission.firstLeg].reverse());
    expect(!!archive.survival).toBe(legs);
    expect(season.leagueApps).toBe(league.stats.apps);
    expect(season.cupRun!.coppa!.field[3][0].teams).toEqual(lorient ? ['Lorient', 'PSG'] : ['PSG', 'Reims']);
    expect(season.cupRun!.coppa!.field[3][0].legs[0].date).toBe(lorient ? '2017-05-27' : '2025-05-24');
  },
);

it.each(replay2025.map(row => String(row[0])))('replays all 306 games of 2025/26 from %s without changing a save', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2025, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    frenchPlayoff: 'ligue-1-2025-v1', members: historicalLigue1Members(2025, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const games = draw.rounds.flatMap(r => r.matches);
  const matrix = replay2025 as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  expect(games).toHaveLength(306);
  expect(new Set(games.map(g => g.home + '|' + g.away)).size).toBe(306);
  expect(games.every(g => g.homeGoals === null && g.awayGoals === null)).toBe(true);
  expect(games.filter(g => g.rescheduled).map(g => [g.date, g.sourceRound, g.home, g.away])).toEqual([
    ['2026-04-22', 26, 'PSG', 'Nantes'], ['2026-05-13', 29, 'Brest', 'Strasbourg'], ['2026-05-13', 29, 'Lens', 'PSG'],
  ]);
  expect(games.filter(g => g.home === 'Nantes' && g.away === 'Toulouse').map(g => g.date)).toEqual(['2026-05-17']);
  expect(games.filter(g => g.home === 'Paris FC' && g.away === 'PSG').map(g => g.date)).toEqual(['2026-05-17']);
  expect(draw.frenchPlayoff).toBeUndefined();
  expect(draw.frenchPlayIns).toBeUndefined();
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2024-v1' })).toBeNull();
  const scores = draw.rounds.map(round => round.matches.map(g => matrix[index.get(g.home)!][2][index.get(g.away)!]!));
  const table = replayFrenchTable(ledger, scores)!;
  expect(table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, 0]]))
    .toEqual(matrix.map(([name, stats]) => [name, stats]));
  expect(table.slice(14).map(t => [t.club, t.points])).toEqual([
    ['Auxerre', 34], ['Nice', 32], ['Nantes', 24], ['Metz', 17],
  ]);
  expect(ledger.rounds).toEqual([]);
  let active = ledger;
  for (let i = 1; i <= 34; i++) {
    active = advancePlayedLeague(active);
    if (club === 'PSG' && [28, 29, 32, 33].includes(i)) {
      const mid = playedLeagueView(JSON.parse(JSON.stringify(active)))!;
      expect(mid.nextOwn!.homeGoals).toBeNull();
      if (i === 28) expect(mid.nextOwn).toMatchObject({ date: '2026-04-22', sourceRound: 26, away: 'Nantes', rescheduled: true });
      if (i === 29) expect(mid.nextOwn!.sourceRound).toBe(31);
      if (i === 32) expect(mid.nextOwn).toMatchObject({ date: '2026-05-13', sourceRound: 29, home: 'Lens', rescheduled: true });
      if (i === 33) {
        expect(mid.table.every(t => t.played === 33)).toBe(true);
        expect(mid.nextOwn).toMatchObject({ date: '2026-05-17', sourceRound: 34, home: 'Paris FC' });
      }
    }
  }
  const final = playedLeagueView(active)!;
  expect(replayFrenchTable(ledger, active.rounds.map(row => row.scores))).toEqual(final.table);
  expect(final.frenchPlayoff?.second).toBe(final.table[15].club);
  expect(final.frenchPlayoff?.first).toBe(final.frenchPlayIns![1].winner);
  expect(final.relegationPlaces).toBe(2);
  if (club === 'Nice') {
    const { container } = render(<PlayedLeagueSeason view={final} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(Array.from(container.querySelectorAll('[data-french-drop]'), e =>
      e.closest('tr')!.getAttribute('data-played-league-table-club'))).toEqual(final.table.slice(16).map(t => t.club));
    expect(container.querySelector('[data-played-league-place="16"]')).toHaveTextContent('Playoff');
  }
});

it('keeps 2025/26 careers on their original calendar, including saves with the earlier cups enabled', () => {
  const signed: CareerState = { ...sign(2025), frenchCalendar2024: 1, historicalCoupe2024: 1, frenchSurvival2024: 1 };
  seed(11422);
  const legacy = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(legacy)!.nextOwn?.date).toBeUndefined();
  expect(readPending({ ...legacy, frenchCalendar2025: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2025: 1, frenchSurvival2025: 1 }, clubs, true, false, false, true));
  expect(readPending(dated)!.nextOwn).toMatchObject({ date: '2025-08-17', home: 'Nantes', away: 'PSG' });
  expect(readPending({ ...dated, frenchCalendar2025: undefined })).toBeNull();
  expect(readPending({ ...dated, frenchSurvival2025: undefined })).toBeNull();
});

it('preserves the original 2025/26 dated saves and locks the Coupe draw after kickoff', () => {
  const signed: CareerState = { ...sign(2025, 'Nice'), frenchCalendar2025: 1, frenchSurvival2025: 1 };
  seed(11422);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.coppa).toBeUndefined();
  expect(readPending({ ...old, historicalCoupe2025: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, historicalCoupe2025: 1 }, clubs, true, false, false, true));
  const view = readPending(dated)!;
  expect(view.coppa![0]).toHaveLength(8);
  expect(view.coppaMatch!.day).toMatchObject({ date: '4 Feb 2026', opponent: 'Montpellier', ground: 'Home' });
  expect(readPending({ ...dated, historicalCoupe2025: undefined })).toBeNull();
  expect(readPending({ ...dated, frenchSurvival2025: undefined })).toBeNull();
});

it.each(replay2017.map(row => String(row[0])))('replays 2017/18 in date order with %s', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2017, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(2017, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const games = draw.rounds.flatMap(r => r.matches);
  expect(games).toHaveLength(380);
  expect(new Set(games.map(g => g.home + '|' + g.away)).size).toBe(380);
  expect(games.every(g => g.homeGoals === null && g.awayGoals === null)).toBe(true);
  expect(games.filter(g => g.rescheduled).map(g => [g.sourceRound, g.date, g.home])).toEqual([
    [8, '2017-11-20', 'Amiens'], [24, '2018-02-20', 'Troyes'], [31, '2018-03-14', 'PSG'],
    [31, '2018-04-04', 'Rennes'], [33, '2018-04-25', 'Caen'],
  ]);
  const matrix = replay2017 as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  const scores = draw.rounds.map(round => round.matches.map(g => matrix[index.get(g.home)!][2][index.get(g.away)!]!));
  const table = replayFrenchTable(ledger, scores)!;
  expect(table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, 0]]))
    .toEqual(matrix.map(([name, stats]) => [name, stats]));
  expect(ledger.rounds).toEqual([]);
  if (club !== 'PSG' && club !== 'Angers') return;
  let state = ledger;
  for (let i = 0; i < 30; i++) state = advancePlayedLeague(state);
  const saved = playedLeagueView(JSON.parse(JSON.stringify(state)))!;
  expect(saved.nextOwn).toMatchObject({ sourceRound: 30, homeGoals: null });
  expect(saved.table.filter(t => t.played === 30).map(t => t.club).sort()).toEqual(['Angers', 'PSG']);
  expect(saved.rounds.flatMap(r => r.matches).filter(m => m.sourceRound === 30).every(g => g.homeGoals === null)).toBe(true);
});

it('keeps older 2017/18 schedules unchanged across a reload', () => {
  const signed = sign(2017);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn!.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2017: 1 })).toBeNull();
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2017: 1 }, clubs, true, false, false, true));
  expect(readPending(dated)!.nextOwn).toMatchObject({ date: '2017-08-05', away: 'Amiens' });
  expect(readPending({ ...dated, frenchCalendar2017: undefined })).toBeNull();
  expect(readPending(dated)!.coppa).toBeUndefined();
  expect(readPending({ ...dated, historicalCoupe2017: 1 })).toBeNull();
  const cup = reload(advanceProSeason({ ...signed, frenchCalendar2017: 1, historicalCoupe2017: 1 },
    clubs, true, false, false, true));
  expect(readPending(cup)!.coppaMatch!.day).toMatchObject({ date: '6 Feb 2018', opponent: 'Sochaux' });
  expect(readPending({ ...cup, historicalCoupe2017: undefined })).toBeNull();
});

it.each(replay2018.map(row => String(row[0])))('replays all 380 games of 2018/19 from %s without changing a save', club => {
  const ledger = openPlayedLeague({ league: 'Ligue 1', year: 2018, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    frenchPlayoff: 'ligue-1-2018-v1', members: historicalLigue1Members(2018, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const draw = playedLeagueView(ledger)!;
  const games = draw.rounds.flatMap(r => r.matches);
  const matrix = replay2018 as [string, number[], ([number, number] | null)[]][];
  const index = new Map(matrix.map(([name], i) => [name, i]));
  expect(games).toHaveLength(380);
  expect(new Set(games.map(g => g.home + '|' + g.away)).size).toBe(380);
  expect(games.every(g => g.homeGoals === null && g.awayGoals === null)).toBe(true);

  const delayed = games.filter(g => g.rescheduled);
  expect(delayed).toHaveLength(17);
  expect(delayed.filter(g => g.date === '2019-01-16').map(g => [g.sourceRound, g.home])).toEqual([
    [17, 'Monaco'], [17, 'Nîmes'], [17, 'Saint-Étienne'], [17, 'Toulouse'], [18, 'Guingamp'],
  ]);
  expect(openPlayedLeague({ ...ledger, frenchPlayoff: 'ligue-1-2020-v1' })).toBeNull();
  const scores = draw.rounds.map(round => round.matches.map(g => matrix[index.get(g.home)!][2][index.get(g.away)!]!));
  const table = replayFrenchTable(ledger, scores)!;
  expect(table.map(t => [t.club, [t.played, t.wins, t.draws, t.losses, t.goalsFor, t.goalsAgainst, t.points, 0]]))
    .toEqual(matrix.map(([name, stats]) => [name, stats]));
  expect(table.slice(16).map(t => [t.club, t.points])).toEqual([
    ['Monaco', 36], ['Dijon', 34], ['Caen', 33], ['Guingamp', 27],
  ]);
  expect(ledger.rounds).toEqual([]);
  let active = ledger;
  for (let i = 1; i <= 38; i++) {
    active = advancePlayedLeague(active);
    if (club === 'PSG' && [23, 26, 31].includes(i)) {
      const next = playedLeagueView(JSON.parse(JSON.stringify(active)))!.nextOwn!;
      expect([next.sourceRound, next.date]).toEqual(i === 23 ? [17, '2019-02-20'] : i === 26 ? [18, '2019-03-12'] : [28, '2019-04-17']);
      expect(next.homeGoals).toBeNull();
      expect(next.rescheduled).toBe(true);
    }
  }
  const final = playedLeagueView(active)!;
  expect(final.frenchPlayoff?.second).toBe(final.table[17].club);
  expect(final.frenchPlayoff?.first).toBe(final.frenchPlayIns![1].winner);
  expect(final.relegationPlaces).toBe(2);
});

it('keeps older 2018/19 schedules and rejects mid-season changes to the league, playoff or cup', () => {
  const signed: CareerState = { ...sign(2018, 'Dijon'), historicalCoupe2019: 1, frenchCalendar2020: 1 };
  seed(11422);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPending(old)!.nextOwn!.date).toBeUndefined();
  expect(readPending({ ...old, frenchCalendar2018: 1 })).toBeNull();
  seed(11422);
  const dated = reload(advanceProSeason({ ...signed, frenchCalendar2018: 1, frenchSurvival2018: 1, historicalCoupe2018: 1 },
    clubs, true, false, false, true));
  const view = readPending(dated)!;
  expect(view.nextOwn).toMatchObject({ home: 'Montpellier', away: 'Dijon', date: '2018-08-11' });
  expect(view.coppaMatch!.day).toMatchObject({ date: '5 Feb 2019', opponent: 'Croix', ground: 'Away' });
  expect(readPending({ ...dated, frenchCalendar2018: undefined })).toBeNull();
  expect(readPending({ ...dated, frenchSurvival2018: undefined })).toBeNull();
  expect(readPending({ ...dated, historicalCoupe2018: undefined })).toBeNull();
});
