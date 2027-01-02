import { afterEach, expect, it, vi } from 'vitest';
import { getCorruptionEvents } from '@/lib/soccerCareerCorruption';
import { advanceCareerPlayedLeague, applyEventChoice, generateRandomEvents, getAllEvents, readPendingPlayedLeague } from '@/lib/soccerCareerEngine';
import { acceptOffer, advanceProSeason, advanceYouthYear, applyRehabChoice, FALLBACK_CLUBS as clubs, initCareer, simulateUCL } from '@/lib/soccerCareerEngine';
import { clubCupEntry, currentCupClub, playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { savedClubCampaign, savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupCalendar, visibleCupGames, nextCupGame } from '@/lib/soccerSeasonCalendar';
import { runningAggregate, savedCupReplay } from '@/lib/soccerCareerCupPlayback';
import season03 from '@/data/frenchCareerCalendar2003.json';
import season04 from '@/data/frenchCareerCalendar2004.json';
import season05 from '@/data/frenchCareerCalendar2005.json';
import season06 from '@/data/frenchCareerCalendar2006.json';
import season07 from '@/data/frenchCareerCalendar2007.json';
import season08 from '@/data/frenchCareerCalendar2008.json';
import season09 from '@/data/frenchCareerCalendar2009.json';
import season10 from '@/data/frenchCareerCalendar2010.json';
import season11 from '@/data/frenchCareerCalendar2011.json';
import season12 from '@/data/frenchCareerCalendar2012.json';
import season13 from '@/data/frenchCareerCalendar2013.json';
import season14 from '@/data/frenchCareerCalendar2014.json';
import season15 from '@/data/frenchCareerCalendar2015.json';
import season16 from '@/data/frenchCareerCalendar2016.json';
import season17 from '@/data/frenchCareerCalendar2017.json';
import season21 from '@/data/frenchCareerCalendar2021.json';
import season22 from '@/data/frenchCareerCalendar2022.json';
import season23 from '@/data/frenchCareerCalendar2023.json';
import season24 from '@/data/frenchCareerCalendar2024.json';
import season25 from '@/data/frenchCareerCalendar2025.json';
import { frenchCalendar } from '@/lib/soccerCareerFrenchCalendar';
import { frenchDrawEdition, usesFrenchDraw, validLeaguePath, frenchQualifyingSlots, leaguePathView, qualifyingLegDate, type LeaguePath, type PathCall } from '@/lib/soccerEuropeanQualifying';
import type { CareerState } from '@/lib/soccerCareerEngine';

afterEach(() => vi.restoreAllMocks());

function reload(state: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  expect(isSoccerCareerSave(saved)).toBe(true);
  return saved as CareerState;
}

function debut(club: string, year: number) {
  let n = 2311597295;
  vi.spyOn(Math, 'random').mockImplementation(() => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296));
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = initCareer('Jo Fields', 'France', 'ST', '2010s', stats, 81, year - 2, clubs, null, 88, null, null, club, undefined, year === 2003 ? 'from2003' : year === 2004 ? 'from2004' : true);
  const offers = reload(advanceYouthYear({ ...start, historicalLigue1: 1, historicalLeagueFields: 1,
    frenchOpeningEntry: 1, europeanAccess: 2 }, clubs));
  const home = offers.pendingOffers.find(o => o.isHomegrown)!;
  const state = reload(acceptOffer(offers, home));
  expect(clubCupEntry(offers, year, home.club)).toEqual(clubCupEntry(state, year, currentCupClub(state)));
  return state;
}

it.each([
  [2003, 'Lyon', 'in'], [2003, 'Monaco', 'in'], [2003, 'Marseille', 'draw'], [2003, 'PSG', 'out'],
  [2004, 'Lyon', 'in'], [2004, 'PSG', 'in'], [2004, 'Monaco', 'draw'], [2004, 'Istres', 'out'],
  [2005, 'Lille', 'in'], [2005, 'Monaco', 'draw'], [2005, 'PSG', 'out'],
  [2017, 'Nice', 'draw'], [2018, 'Lyon', 'in'], [2019, 'Lyon', 'in'],
  [2020, 'Rennes', 'in'], [2020, 'Lille', 'out'], [2021, 'Monaco', 'draw'],
  [2022, 'Monaco', 'draw'], [2023, 'Marseille', 'draw'],
  [2024, 'Brest', 'in'], [2024, 'Lille', 'draw'], [2025, 'Nice', 'draw'], [2025, 'Paris FC', 'out'],
] as const)('uses the previous French table in %i for %s', (year, name, status) => {
  const player = debut(name, year);
  const club = currentCupClub(player);
  for (const tier of [1, 4]) {
    const entry = clubCupEntry(player, year, { ...club, tier });
    expect(entry).toMatchObject({ status, league: 'Ligue 1', cup: { cup: 'ucl' } });
  }
});

it('keeps first-team eligibility off legacy saves and inconsistent or completed youth paths', () => {
  const state = debut('Rennes', 2020);
  const club = currentCupClub(state);
  const legacy = { ...state, frenchOpeningEntry: undefined };
  expect(clubCupEntry(legacy, 2020, club).reason).toBe('tier');
  for (const changed of [{ historicalLigue1: undefined }, { frenchAcademyYear: 2021 },
    { seasons: state.seasons.slice(1) }, { seasons: state.seasons.map(row => ({ ...row, age: 16 })) },
    { seasons: state.seasons.map(row => ({ ...row, type: 'playing' as const })) }]) {
    expect(clubCupEntry({ ...state, ...changed }, 2020, club).reason).not.toBe('opening');
  }
  expect(clubCupEntry(state, 2021, club).reason).not.toBe('opening');
  expect(clubCupEntry(state, 2020, { ...club, country: 'Italy' }).reason).not.toBe('opening');
});

it('restores the opening qualifier, rejects a duplicate call and uses the same result at kickoff', () => {
  const year = 2021;
  const state = debut('Monaco', year);
  const club = currentCupClub(state);
  const entry = (player: CareerState) => clubCupEntry(player, year, club);
  expect(entry(state).reason).toBe('qualifying');
  expect(playCareerQualifier(state, 1, 'attack')).toBe(state);
  let player = state;
  for (let i = 0; i < 4 && entry(player).status === 'draw'; i++) {
    player = reload(playCareerQualifier(player, i, 'attack'));
    expect(player.qualifyingPath?.calls).toHaveLength(i + 1);
    expect(playCareerQualifier(player, i, 'attack')).toBe(player);
  }
  expect(entry(player).status).not.toBe('draw');
  const row = { ...state.seasons.at(-1)!, year, age: 18, type: 'playing' as const,
    club: club.name, clubTier: club.tier, clubCountry: club.country };
  const result = simulateUCL(player, row);
  expect(result.qualified).toBe(entry(player).status === 'in');
  expect(result.qualifying).toEqual(player.qualifyingPath);
});

it.each([
  [2015, 'Monaco', 'Lou 60', 'Young Boys', 'Valencia', 3, 'Through on away goals'],
  [2016, 'Monaco', 'Lou 117', 'Fenerbahçe', 'Villarreal', 3, 'Through on penalties'],
  [2017, 'Nice', 'Lou 2', 'Ajax', 'Napoli', 1, 'Through on away goals'],
] as const)('restores the third-place ties in %i without changing old careers', (year, club, playerName, rival, playoff, leg, decision) => {
  const start = { ...debut(club, year), playerName };
  const entry = (state: CareerState) => clubCupEntry(state, year, currentCupClub(state));
  for (const frenchGroupPots of [undefined, 1, 2] as const) {
    const legacy = reload({ ...start, frenchGroupPots });
    expect(entry(legacy)).toMatchObject({ status: 'draw', reason: 'opening' });
    expect(playCareerQualifier(legacy, 0, 'balance')).toBe(legacy);
  }
  let state = reload({ ...start, frenchGroupPots: 3 });
  const path = entry(state).path!;
  expect(path.frenchThird).toBe(1);
  expect(leaguePathView(path).next).toMatchObject({ home: year === 2017 ? club : rival, round: 0, leg: 1 });
  for (let i = 0; i < 4; i++) {
    expect(entry(state).status).toBe('draw');
    state = reload(playCareerQualifier(state, i, 'balance'));
    expect(playCareerQualifier(state, i, 'attack')).toBe(state);
    expect(state.qualifyingPath!.calls).toHaveLength(i + 1);
  }
  expect(entry(state).status).toBe('in');
  expect(playCareerQualifier(state, 4, 'balance')).toBe(state);
  const end = reload(advanceProSeason(state, clubs));
  const row = end.seasons.at(-1)!;
  const route = qualifying(end)!;
  expect(route.matches.map(m => m.opponent)).toEqual([rival, rival, playoff, playoff]);
  expect(route.matches.map(m => m.home)).toEqual([year === 2017, year !== 2017, false, true]);
  expect(savedCupReplay(end, row, route, leg).returnLeg).toMatchObject({ qualifier: { decision } });
  expect(savedClubCampaign(end, row)?.qualified).toBe(true);
  expect(qualifying({ ...end, frenchGroupPots: 2 })).toBeUndefined();
  for (const patch of [{ year: 2014 }, { club: 'Ajax' }, { seed: path.seed + 1 }, { german: 1 as const },
    { spanish: 4 as const }, { exempt: club }, { frenchThird: undefined }, { frenchDirect: [club] }]) {
    const altered = { ...state.qualifyingPath!, ...patch };
    expect(validLeaguePath(altered, path)).toBe(false);
    const edited = { ...row, clubCupRun: { ...row.clubCupRun!, qualifying: altered } };
    expect(qualifying(end, edited)).toBeUndefined();
  }
});

it('stops after an away-goal exit against Ajax even when a saved call is appended', () => {
  let state = reload({ ...debut('Nice', 2017), playerName: 'Lou 19', frenchGroupPots: 3 });
  for (const i of [0, 1]) state = reload(playCareerQualifier(state, i, 'balance'));
  const path = state.qualifyingPath!;
  const view = leaguePathView(path);
  expect(view.rounds).toHaveLength(1);
  expect(view.rounds[0][0]).toMatchObject({ aggregate: [3, 3], winner: 'Ajax', byAwayGoals: true });
  expect(view.next).toBeUndefined();
  expect(playCareerQualifier(state, 2, 'contain')).toBe(state);
  expect(validLeaguePath({ ...path, calls: [...path.calls, 'attack'] })).toBe(false);
});

function play(year: number, calls: PathCall[], injury = false) {
  let state = debut(year === 2023 ? 'Marseille' : 'Monaco', year);
  calls.forEach((call, i) => { state = reload(playCareerQualifier(state, i, call)); });
  if (injury) {
    let n = 12;
    vi.spyOn(Math, 'random').mockImplementation(() => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  return reload(advanceProSeason(state, clubs));
}
const qualifying = (state: CareerState, row = state.seasons.at(-1)!) =>
  savedSeasonCompetitions(state, row).find(c => c.id === 'qualifying');

it('keeps the first result when the club then loses the playoff and starts the second aggregate at zero', () => {
  const state = play(2021, ['attack', 'attack', 'balance', 'attack']);
  const raw = JSON.stringify(state);
  const row = state.seasons.at(-1)!;
  const cup = qualifying(state)!;
  expect(cup.result).toBe('Out');
  expect(cup.matches.map(m => [m.round, m.opponent, m.home, m.result])).toEqual([
    ['Third qualifying round, leg 1', 'Sparta Prague', false, undefined],
    ['Third qualifying round, leg 2', 'Sparta Prague', true, 'Through'],
    ['Playoff, leg 1', 'Genk', true, undefined],
    ['Playoff, leg 2', 'Genk', false, 'Out'],
  ]);
  for (const [index, score] of [[1, [6, 4]], [3, [1, 6]]] as const) {
    const first = savedCupReplay(state, row, cup, index - 1);
    expect(first.steps).toHaveLength(1);
    expect(first.returnLeg).toBeUndefined();
    const replay = savedCupReplay(state, row, cup, index);
    expect(replay.steps[0].score).toEqual(first.steps[0].score);
    expect(runningAggregate(replay.steps, replay.returnLeg, replay.steps.length - 1)).toEqual(score);
    expect(replay.returnLeg).toMatchObject({ qualifier: { decision: cup.matches[index].result + ' on aggregate' } });
    for (const change of [{ round: 'Qualifying, leg 2' }, { opponent: 'PSV' }, { goalsFor: 10 }, { home: !cup.matches[index].home }]) {
      const altered = structuredClone(cup);
      Object.assign(altered.matches[index], change);
      expect(savedCupReplay(state, row, altered, index).steps).toEqual([]);
    }
  }
  expect(JSON.stringify(state)).toBe(raw);
});

it('keeps penalties separate and closes qualifying after a first-round exit', () => {
  const state = play(2022, ['contain', 'attack']);
  const row = state.seasons.at(-1)!;
  const cup = qualifying(state)!;
  expect(cup.matches).toHaveLength(2);
  expect(cup.matches[1]).toMatchObject({ result: 'Out', opponent: 'PSV', home: false });
  const review = savedCupReplay(state, row, cup, 1);
  expect(review.steps.map(step => step.label)).toEqual(['First leg', '90 minutes', 'After extra time', 'Penalty result']);
  expect(review.steps.at(-1)).toMatchObject({ score: [2, 4], shootout: true });
  expect(runningAggregate(review.steps, review.returnLeg, 3)).toEqual([2, 2]);
  expect(qualifying(state, { ...row, clubCupRun: { ...row.clubCupRun!, qualifying: {
    ...row.clubCupRun!.qualifying!, calls: ['contain', 'attack', 'attack', 'attack'],
  } } })).toBeUndefined();
});

it('shows only the saved draw for the right club, edition and previous table', () => {
  const state = play(2023, ['attack', 'attack', 'attack', 'attack']);
  const row = state.seasons.at(-1)!;
  const run = row.clubCupRun!;
  const path = run.qualifying!;
  const cup = qualifying(state)!;
  expect(cup.matches).toHaveLength(4);
  const moved = { ...state, currentClub: 'Lyon', currentLeague: 'Ligue 1', qualifyingPath: undefined };
  expect(qualifying(reload(moved))).toEqual(cup);
  for (const change of [{ seed: path.seed + 1 }, { club: 'Lyon' }, { year: 2022 }, { calls: path.calls.slice(0, 3) },
    { calls: [] }, { exempt: path.club }, { calls: ['bad'] }]) {
    const invalid = { ...path, ...change } as LeaguePath;
    expect(qualifying(state, { ...row, clubCupRun: { ...run, qualifying: invalid } })).toBeUndefined();
  }
  expect(qualifying(state, { ...row, clubCupRun: { ...run, qualified: !run.qualified } })).toBeUndefined();
  expect(qualifying(state, { ...row, clubCountry: 'Germany' })).toBeUndefined();
  expect(qualifying({ ...state, playerName: 'Different intake' })).toBeUndefined();
  expect(qualifying({ ...state, seasons: [row] })).toBeUndefined();
  expect(qualifying({ ...state, seasons: [state.seasons[0], state.seasons[0], row] })).toBeUndefined();
  expect(qualifying({ ...state, frenchOpeningEntry: undefined })).toBeUndefined();
});

it('restores a completed draw through every rehab option without adding appearances or trophies', () => {
  const state = play(2021, ['attack', 'attack', 'attack', 'attack'], true);
  expect(state.phase).toBe('rehab_choice');
  const row = state.seasons.at(-1)!;
  const cup = qualifying(state)!;
  expect(cup.matches).toHaveLength(4);
  expect(cup.result).toBe('Through');
  expect(row.playedFrenchQualifier).toEqual(state.qualifyingPath);
  const legacy = { ...row, playedFrenchQualifier: undefined };
  expect(qualifying(state, legacy)).toEqual(cup);
  expect(qualifying({ ...state, qualifyingPath: undefined }, legacy)).toBeUndefined();
  for (const i of [0, 1, 2]) {
    const recovered = reload({ ...applyRehabChoice(state, i, clubs), qualifyingPath: undefined });
    const snapshot = recovered.seasons.at(-1)!;
    expect(snapshot.clubCupRun).toBeUndefined();
    expect(snapshot.championsLeague).toBe(false);
    expect(snapshot.apps).toBe(row.apps);
    expect(qualifying(recovered)).toEqual(cup);
  }
});

it.each([
  [2024, 'Lille', 'Brest', ['PSG', 'Monaco', 'Brest'], 'Fenerbahçe', '6 Aug 2024'],
  [2025, 'Nice', 'Monaco', ['PSG', 'Marseille', 'Monaco'], 'Benfica', '6 Aug 2025'],
] as const)('gives fourth two ties and third direct entry only on new %i paths', (year, name, third, direct, rival, day) => {
  const old = debut(name, year);
  const club = currentCupClub(old);
  expect(clubCupEntry(old, year, club).path).toBeUndefined();
  const state = reload({ ...old, frenchFourthEntry: 1 });
  const entry = clubCupEntry(state, year, club);
  expect(entry).toMatchObject({ status: 'draw', reason: 'qualifying', rank: 4, path: { frenchDirect: direct } });
  expect(leaguePathView(entry.path!).next).toMatchObject({ home: name, away: rival, leg: 1 });
  expect(qualifyingLegDate(entry.path!, 1)).toBe(day);
  const team = { ...debut(third, year), frenchFourthEntry: 1 as const };
  expect(clubCupEntry(team, year, currentCupClub(team)).status).toBe('in');
  const first = reload(playCareerQualifier(state, 0, 'attack'));
  expect(playCareerQualifier(first, 0, 'attack')).toBe(first);
  for (const frenchDirect of [[name, ...direct.slice(1)], [...direct].reverse(), ['PSG', 'PSG', third], ['Bogus']]) {
    const bad = { ...first, qualifyingPath: { ...first.qualifyingPath!, frenchDirect } };
    expect(clubCupEntry(bad, year, club).path).toEqual(entry.path);
    expect(playCareerQualifier(bad, 1, 'attack')).toBe(bad);
  }
});

it('keeps the two qualifying winners and all 144 fixtures in a restored 2025 league phase', () => {
  let state: CareerState = { ...debut('Nice', 2025), frenchFourthEntry: 1 };
  for (const [i, call] of (['attack', 'attack', 'attack', 'balance'] as const).entries()) {
    state = reload(playCareerQualifier(state, i, call));
  }
  const end = reload(advanceProSeason(state, clubs));
  const row = end.seasons.at(-1)!;
  const raw = JSON.stringify(end);
  const cup = qualifying(end)!;
  expect(cup.result).toBe('Through');
  expect(cup.matches.map(m => [m.qualifyingDateLabel, m.home, m.opponent])).toEqual([
    ['6 Aug 2025', true, 'Benfica'], ['12 Aug 2025', false, 'Benfica'],
    ['20 Aug 2025', false, 'Feyenoord'], ['27 Aug 2025', true, 'Feyenoord'],
  ]);
  const run = savedClubCampaign(end, row)!;
  expect(run).toBe(row.clubCupRun);
  const stage = run.firstStage!.stages[0];
  expect(stage.leagueScores).toHaveLength(288);
  expect(new Set(stage.table!.map(r => r.club)).size).toBe(36);
  expect(stage.table!.map(r => r.club)).toEqual(expect.arrayContaining(['Nice', 'PSG', 'Marseille', 'Monaco', 'Club Brugge']));
  for (const loser of ['Benfica', 'Feyenoord', 'Fenerbahçe', 'Rangers', 'Salzburg', 'Viktoria Plzeň']) {
    expect(stage.table!.some(r => r.club === loser)).toBe(false);
  }
  expect(new Set(stage.games.map(m => m.opponent)).size).toBe(8);
  expect(stage.games.filter(m => m.home)).toHaveLength(4);
  expect(run.matches.every(m => stage.table!.some(r => r.club === m.opponent))).toBe(true);
  expect(qualifying({ ...end, currentClub: 'Lyon' })).toEqual(cup);
  for (const change of ['score', 'venue', 'seed', 'table', 'clubs', 'qualifier', 'knockout']) {
    const copy = structuredClone(row);
    const altered = copy.clubCupRun!;
    const phase = altered.firstStage!.stages[0];
    if (change === 'score') phase.leagueScores![0]++;
    if (change === 'venue') phase.games[0].home = !phase.games[0].home;
    if (change === 'seed') altered.qualifying!.seed++;
    if (change === 'table') phase.table![35].pts++;
    if (change === 'clubs') altered.qualifying!.frenchDirect!.reverse();
    if (change === 'qualifier') altered.qualifying!.calls[3] = 'attack';
    if (change === 'knockout') altered.matches[0].opponent = 'Benfica';
    expect(savedClubCampaign(end, copy), change).toBeNull();
    expect(savedSeasonCompetitions(end, copy).some(c => c.id === 'club'), change).toBe(false);
  }
  expect(JSON.stringify(end)).toBe(raw);
});

it('plays uncalled legs on balanced without claiming a complete player replay', () => {
  const state = playCareerQualifier({ ...debut('Lille', 2024), frenchFourthEntry: 1 }, 0, 'contain');
  const expected = leaguePathView(state.qualifyingPath!, true);
  const end = reload(advanceProSeason(reload(state), clubs));
  const run = end.seasons.at(-1)!.clubCupRun!;
  expect(run.qualified).toBe(expected.through);
  expect(run.qualifying?.calls).toEqual(['contain']);
  expect(qualifying(end)).toBeUndefined();
});

// Explicit fixtures test the reveal order separately from the score simulation.
it('holds back each later leg and the league phase until the preceding game is revealed', () => {
  const matches = [6, 12, 20, 27].map((day, i) => ({
    qualifyingDay: '2025-08-' + String(day).padStart(2, '0'), frenchQualifyingAfter: Math.max(0, i - 1),
    round: (i < 2 ? 'Third qualifying round' : 'Playoff') + ', leg ' + (1 + i % 2),
    result: i % 2 ? 'Through' : undefined, opponent: i < 2 ? 'Benfica' : 'Feyenoord',
    goalsFor: 2, goalsAgainst: 1, home: i === 0 || i === 3,
  }));
  const draw = { id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches };
  const phase = { id: 'club' as const, name: 'Champions League', result: 'League Phase',
    matches: [{ round: 'League phase, game 1', opponent: 'Chelsea', goalsFor: 1, goalsAgainst: 0 }] };
  const schedule = cupCalendar([phase, draw], 34);
  expect(schedule.map(m => m.previous)).toEqual([null, 'qualifying:0', 'qualifying:1', 'qualifying:2', 'qualifying:3']);
  expect(schedule.map(m => m.afterLeague)).toEqual([0, 0, 1, 2, 3]);
  const seen = new Set<string>();
  for (const entry of schedule) {
    expect(visibleCupGames(schedule, seen).at(-1)).toBe(entry);
    if (entry.afterLeague) expect(nextCupGame(schedule, entry.afterLeague - 1, seen)).toBeNull();
    expect(nextCupGame(schedule, entry.afterLeague, seen)).toBe(entry);
    seen.add(entry.id);
  }
  expect(nextCupGame(schedule, 34, seen)).toBeNull();
  expect(cupCalendar([draw], 38)).toEqual([]);
  for (const change of [{ frenchQualifyingAfter: 35 }, { frenchQualifyingAfter: 0 }, { result: 'Out' },
    { qualifyingDay: matches[0].qualifyingDay }, { opponent: 'PSV' }, { home: false }, { germanMatchday: 1 }]) {
    const altered = { ...draw, matches: [...matches.slice(0, 3), { ...matches[3], ...change }] };
    expect(cupCalendar([altered], 34)).toEqual([]);
  }
  for (const n of [1, 2, 3]) expect(cupCalendar([{ ...draw, matches: matches.slice(0, n) }], 34)).toEqual([]);
  const exit = { ...draw, result: 'Out', matches: [matches[0], { ...matches[1], goalsAgainst: 4, result: 'Out' }] };
  expect(cupCalendar([exit], 34).map(g => g.afterLeague)).toEqual([0, 0]);
});

it.each([
  [2003, 'Marseille', 'Jules 17', 'Austria Wien', false, 13, 27, [[1, 0], [0, 0]], true],
  [2004, 'Monaco', 'Jules 7103', 'Gorica', false, 11, 24, [[3, 0], [6, 0]], true],
  [2005, 'Monaco', 'Jules 49', 'Real Betis', false, 9, 23, [[0, 1], [2, 2]], false],
  [2006, 'Lille', 'Jules 111', 'Rabotnički', true, 9, 23, [[3, 0], [1, 0]], true],
  [2007, 'Toulouse', 'Jules 3711', 'Liverpool', true, 15, 28, [[0, 1], [0, 4]], false],
  [2008, 'Marseille', 'Jules 248', 'Brann', false, 13, 27, [[1, 0], [2, 1]], true],
] as const)('plays the two archived third-round scores for %i and keeps prior careers on their own entry rules',
  (year, team, playerName, opponent, home, first, second, scores, through) => {
    const start = { ...debut(team, year), playerName };
    const club = currentCupClub(start);
    const frenchGroupPots = frenchDrawEdition(year);
    const firstYear = year <= 2004 ? 2003 : 2005;
    expect(frenchGroupPots).toBe(firstYear);
    const older = [undefined, 1, 2, 3, 4, 2009] as const;
    for (const edition of firstYear === 2003 ? [...older, 2005 as const] : older) {
      const entry = clubCupEntry(reload({ ...start, frenchGroupPots: edition }), year, club);
      expect(entry).toMatchObject({ status: 'draw', reason: 'opening' });
      expect(entry.path).toBeUndefined();
      expect(usesFrenchDraw(year, edition)).toBe(false);
    }
    for (let y = firstYear; y <= 2023; y++) expect(usesFrenchDraw(y, frenchGroupPots)).toBe(true);
    for (const y of [firstYear - 1, 2006.5, 2024]) expect(usesFrenchDraw(y, frenchGroupPots)).toBe(false);
    let state = reload({ ...start, frenchGroupPots });
    for (const i of [0, 1]) {
      state = reload(playCareerQualifier(state, i, 'balance'));
      expect(playCareerQualifier(state, i, 'attack')).toBe(state);
    }
    const path = state.qualifyingPath!;
    expect(leaguePathView(path)).toMatchObject({ through, winners: [through ? team : opponent] });
    expect(leaguePathView(path).rounds).toHaveLength(1);
    expect(playCareerQualifier(state, 2, 'attack')).toBe(state);
    expect(validLeaguePath({ ...path, calls: [...path.calls, 'contain'] })).toBe(false);
    const end = reload(advanceProSeason(state, clubs));
    const row = end.seasons.at(-1)!;
    const cup = qualifying(end)!;
    expect(cup.matches.map(m => [m.round, m.opponent, m.qualifyingDateLabel, m.home, m.goalsFor, m.goalsAgainst])).toEqual([
      ['Third qualifying round, leg 1', opponent, first + ' Aug ' + year, home, ...scores[0]],
      ['Third qualifying round, leg 2', opponent, second + ' Aug ' + year, !home, ...scores[1]],
    ]);
    expect(savedCupReplay(end, row, cup, 1).steps.map(s => s.score)).toEqual(scores);
    expect(qualifying({ ...end, frenchGroupPots: 2009 })).toBeUndefined();
    expect(row.clubCupRun?.qualified).toBe(through);
    expect(cup.result).toBe(through ? 'Through' : 'Out');
    if (through) expect(savedClubCampaign(end, row)?.qualified).toBe(true);
    else expect(savedClubCampaign(end, row)).toBeNull();
  });

it.each([
  [2003, season03[2003], [13, 27], 0, 0],
  [2004, season04[2004], [11, 24], 0, 0],
  [2005, season05[2005], [9, 23], 0, 2],
  [2006, season06[2006], [9, 23], 0, 0],
  [2007, season07[2007], [15, 28], 16, 32],
  [2008, season08[2008], [13, 27], 0, 0],
] as const)('fits both legs around the full %i calendar, including alternate finishers', (year, field, actual, overlaps, moved) => {
  let clashes = 0, shifts = 0;
  for (const [index, club] of field.clubs.entries()) {
    const dates = frenchCalendar(year, club)!.map(round => round.find(m => m.pair.includes(index))!.date);
    const path: LeaguePath = { v: 1, club, year, frenchThird: 1, calls: [], seed: 1 };
    const slots = frenchQualifyingSlots(year, dates, 1, club)!;
    expect(slots).toHaveLength(2);
    const labels = slots.map(({ qualifyingDay, frenchQualifyingAfter }, i) => {
      const day = year + '-08-' + String(actual[i]).padStart(2, '0');
      const shifted = day !== qualifyingDay;
      if (dates.includes(day)) clashes++;
      if (shifted) shifts++;
      const label = Number(qualifyingDay.slice(-2)) + ' Aug ' + year + (shifted ? ' (simulated move for Ligue 1)' : '');
      expect(qualifyingLegDate(path, i + 1)).toBe(label);
      expect(dates.every(date => Math.abs(Date.parse(date) - Date.parse(qualifyingDay)) >= 172800000)).toBe(true);
      expect(frenchQualifyingAfter).toBe(dates.filter(d => d < qualifyingDay).length);
      return label;
    });
    const matches = slots.map((slot, i) => ({ ...slot, round: 'Third qualifying round, leg ' + (i + 1),
      opponent: 'Opponent', home: !i, goalsFor: 1, goalsAgainst: 0, result: i ? 'Through' : undefined }));
    const record = { id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches, frenchPlayoffClub: club };
    const games = cupCalendar([record], 38);
    expect(games.map(g => g.dateLabel)).toEqual(labels);
    expect(games.map(g => g.previous)).toEqual([null, 'qualifying:0']);
    expect(cupCalendar([{ ...record, matches: [{ ...matches[0], round: 'Playoff, leg 1' }, matches[1]] }], 38)).toEqual([]);
    if (labels.some(label => label.includes('simulated'))) {
      expect(cupCalendar([{ ...record, frenchPlayoffClub: undefined }], 38)).toEqual([]);
    }
  }
  expect([clashes, shifts]).toEqual([overlaps, moved]);
});

it.each([
  [2009, 'Lyon', 'Max 663', 'Anderlecht', true, 19, 25, [[5, 1], [3, 1]]],
  [2010, 'Auxerre', 'Max 71', 'Zenit Saint Petersburg', false, 17, 25, [[0, 1], [2, 0]]],
  [2011, 'Lyon', 'Max 449', 'Rubin Kazan', true, 16, 24, [[3, 1], [1, 1]]],
] as const)('restores both legs of the %i playoff and leaves older careers alone', (year, team, playerName, opponent, home, day, returnDay, scores) => {
  const start = { ...debut(team, year), playerName };
  const club = currentCupClub(start);
  const frenchGroupPots = frenchDrawEdition(year);
  expect(frenchGroupPots).toBe(2009);
  for (const edition of [undefined, 1, 2, 3, 4] as const) {
    const entry = clubCupEntry(reload({ ...start, frenchGroupPots: edition }), year, club);
    expect(entry).toMatchObject({ status: 'draw', reason: 'opening' });
    expect(entry.path).toBeUndefined();
    expect(usesFrenchDraw(year, edition)).toBe(false);
  }
  for (let y = 2009; y <= 2023; y++) expect(usesFrenchDraw(y, frenchGroupPots)).toBe(true);
  for (const y of [2008, 2009.5, 2024]) expect(usesFrenchDraw(y, frenchGroupPots)).toBe(false);
  let state = reload({ ...start, frenchGroupPots });
  for (const i of [0, 1]) {
    state = reload(playCareerQualifier(state, i, 'balance'));
    expect(playCareerQualifier(state, i, 'attack')).toBe(state);
  }
  const path = state.qualifyingPath!;
  expect(leaguePathView(path)).toMatchObject({ through: true, winners: [team] });
  expect(leaguePathView(path).rounds).toHaveLength(1);
  expect(playCareerQualifier(state, 2, 'attack')).toBe(state);
  expect(validLeaguePath({ ...path, calls: [...path.calls, 'contain'] })).toBe(false);
  const end = reload(advanceProSeason(state, clubs));
  const row = end.seasons.at(-1)!;
  const cup = qualifying(end)!;
  expect(cup.matches.map(m => [m.round, m.opponent, m.qualifyingDateLabel, m.home, m.goalsFor, m.goalsAgainst])).toEqual([
    ['Playoff, leg 1', opponent, day + ' Aug ' + year, home, ...scores[0]],
    ['Playoff, leg 2', opponent, returnDay + ' Aug ' + year, !home, ...scores[1]],
  ]);
  expect(savedCupReplay(end, row, cup, 1).steps.map(s => s.score)).toEqual(scores);
  expect(qualifying({ ...end, frenchGroupPots: 4 })).toBeUndefined();
  expect(savedClubCampaign(end, row)?.qualified).toBe(true);
});

it.each([
  [2009, season09[2009], 19, 25], [2010, season10[2010], 17, 25], [2011, season11[2011], 16, 24],
] as const)('fits both playoff legs round the %i league schedule including rescheduled fixtures', (year, season, first, second) => {
  for (const [index, club] of season.clubs.entries()) {
    const dates = frenchCalendar(year, club)!.map(round => round.find(m => m.pair.includes(index))!.date);
    const moved = year === 2010 && ['Monaco', 'Montpellier'].includes(club);
    const path: LeaguePath = { v: 1, club, year, frenchThird: 1, calls: [], seed: 1 };
    const slots = frenchQualifyingSlots(year, dates, 1, club)!;
    const day = moved ? 19 : first;
    const label = day + ' Aug ' + year + (moved ? ' (simulated move for Ligue 1)' : '');
    expect(qualifyingLegDate(path, 1)).toBe(label);
    expect(frenchQualifyingSlots(year, dates, 2, club)).toBeUndefined();
    expect(slots).toEqual([{ qualifyingDay: year + '-08-' + day, frenchQualifyingAfter: 2 },
      { qualifyingDay: year + '-08-' + second, frenchQualifyingAfter: 3 }]);
    const matches = slots.map((slot, i) => ({
      ...slot, round: 'Playoff, leg ' + (i + 1), opponent: year === 2010 ? 'Zenit Saint Petersburg' : year === 2011 ? 'Rubin Kazan' : 'Anderlecht',
      home: year === 2010 ? !!i : !i,
      goalsFor: i ? 2 : 1, goalsAgainst: 0, result: i ? 'Through' : undefined,
    }));
    const record = { id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches, frenchPlayoffClub: club };
    const games = cupCalendar([record], 38);
    expect(games.map(g => g.dateLabel)).toEqual([label, second + ' Aug ' + year]);
    expect(games.map(g => g.previous)).toEqual([null, 'qualifying:0']);
    if (moved) {
      expect(dates[1]).toBe('2010-08-17');
      expect(dates).not.toContain(slots[0].qualifyingDay);
      expect(cupCalendar([{ ...record, frenchPlayoffClub: 'Auxerre' }], 38)).toEqual([]);
      expect(cupCalendar([{ ...record, matches: [{ ...matches[0], qualifyingDay: dates[1] }, matches[1]] }], 38)).toEqual([]);
    }
  }
});

it('protects a completed Ligue 1 season from new and already queued Golden Boot deals', () => {
  const start = { ...debut('Lyon', 2009), playerName: 'Ben 37', frenchGroupPots: 2009 as const,
    frenchCalendar2009: 1 as const, frenchMatchModel: 1 as const, europeanKnockoutRules: 1 as const };
  let state = playCareerQualifier(playCareerQualifier(start, 0, 'balance'), 1, 'balance');
  let seed = 1388345443;
  vi.mocked(Math.random).mockImplementation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296));
  state = advanceProSeason(state, clubs, true, false, false, true);
  for (let n = 0; n < 76; n++) {
    const v = readPendingPlayedLeague(state)!;
    if (v.state === 'finished') break;
    state = advanceCareerPlayedLeague(state, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
      : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  state = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
  const row = state.seasons.at(-1)!;
  expect(row.playedLeague?.rounds).toHaveLength(38);
  vi.mocked(Math.random).mockReturnValue(0.1);
  const player = { ...state, overall: 85, phase: 'random_events' as const };
  const find = (s: CareerState) => getCorruptionEvents(s).find(e => e.id === 333);
  expect(find(player)).toBeUndefined();
  const quick = { ...player, seasons: [...state.seasons.slice(0, -1), { ...row, playedLeague: undefined }] };
  const deal = find(quick)!;
  expect(deal.title).toBe('Golden Boot Arithmetic');
  expect(getAllEvents(player).some(e => e.id === 333)).toBe(false);
  // A seeded draw with an expired slot should retain every other pick.
  const draw = (s: CareerState, playerName: string) => {
    const copy = { ...s, playerName, eventLastFired: {} as Record<string, number> };
    const ids = generateRandomEvents(copy).map(e => e.id);
    return { ids, fired: copy.eventLastFired };
  };
  let replaced = false;
  for (let i = 0; i < 128 && (!replaced || i < 8); i++) {
    const name = 'Draw ' + i;
    const original = draw(quick, name);
    const played = draw(player, name);
    expect(played.ids).not.toContain(333);
    expect(played.fired['333']).toBeUndefined();
    expect(played.ids).toHaveLength(original.ids.length);
    expect(played.ids.filter((_, j) => original.ids[j] !== 333)).toEqual(original.ids.filter(id => id !== 333));
    if (original.ids.includes(333)) {
      replaced = true;
      expect(new Set(played.ids).size).toBe(played.ids.length);
      expect(draw(player, name)).toEqual(played);
    }
  }
  expect(replaced).toBe(true);
  const next = getAllEvents(quick).find(e => e.id !== 333)!;
  expect(next).toBeDefined();
  const queued = { ...player, pendingEvents: [deal, next] };
  const saved = JSON.stringify(row);
  for (const candidate of [queued, reload(queued)]) {
    const after = applyEventChoice(candidate, 0, clubs);
    expect(after.pendingEvents.map(e => e.id)).toEqual([next.id]);
    expect(JSON.stringify(after.seasons.at(-1))).toBe(saved);
    expect(after.corruptionHeat).toBe(candidate.corruptionHeat);
    expect(after.integrityBonus).toBe(candidate.integrityBonus);
    expect(after.lifeFlags).toEqual(candidate.lifeFlags);
    expect(after.events).toEqual(candidate.events);
    expect(after.phase).toBe('random_events');
  }
  const accepted = applyEventChoice({ ...quick, pendingEvents: [deal, next] }, 0, clubs);
  expect(accepted.seasons.at(-1)!.goals).toBe(row.goals + 4);
  expect(quick.seasons.at(-1)!.goals).toBe(row.goals);
  expect(JSON.stringify(row)).toBe(saved);
});

it('only opts new careers into the 2012 to 2014 French draw', () => {
  for (const [year, name] of [[2012, 'Lille'], [2013, 'Lyon'], [2014, 'Lille']] as const) {
    const state = debut(name, year);
    const club = currentCupClub(state);
    for (const frenchGroupPots of [undefined, 1, 2, 3] as const) {
      const entry = clubCupEntry({ ...state, frenchGroupPots }, year, club);
      expect(entry).toMatchObject({ status: 'draw', reason: 'opening' });
      expect(entry.path).toBeUndefined();
      expect(usesFrenchDraw(year, frenchGroupPots)).toBe(false);
    }
    const frenchGroupPots = frenchDrawEdition(year);
    expect(frenchGroupPots).toBe(4);
    expect(clubCupEntry({ ...state, frenchGroupPots }, year, club)).toMatchObject({
      status: 'draw', reason: 'qualifying', rank: 3, path: { frenchThird: 1 },
    });
  }
  for (const [year, edition] of [[2015, 3], [2018, 2], [2021, 1]]) {
    expect(frenchDrawEdition(year)).toBe(edition);
    expect(usesFrenchDraw(year, 4)).toBe(true);
  }
  for (const year of [2011, 2024]) expect(usesFrenchDraw(year, 4)).toBe(false);
  for (const edition of [0, 3.5, 5, NaN]) expect(usesFrenchDraw(2013, edition)).toBe(false);
});

it('replays the 2012 Lille comeback in extra time and never opens another tie', () => {
  let state = reload({ ...debut('Lille', 2012), playerName: 'Max 272', frenchGroupPots: 4 });
  for (const i of [0, 1]) state = reload(playCareerQualifier(state, i, 'balance'));
  const path = state.qualifyingPath!;
  expect(leaguePathView(path)).toMatchObject({ through: true, winners: ['Lille'], rounds: [[{
    teams: ['Copenhagen', 'Lille'], aggregate: [1, 2], legs: [{ goals: [1, 0] }, { goals: [1, 0], extra: [1, 0] }],
  }]] });
  expect(playCareerQualifier(state, 2, 'attack')).toBe(state);
  expect(validLeaguePath({ ...path, calls: [...path.calls, 'balance'] })).toBe(false);
  const end = reload(advanceProSeason(state, clubs));
  const row = end.seasons.at(-1)!;
  const cup = qualifying(end)!;
  expect(cup.matches.map(g => [g.round, g.qualifyingDateLabel, g.home, g.goalsFor, g.goalsAgainst])).toEqual([
    ['Playoff, leg 1', '21 Aug 2012', false, 0, 1], ['Playoff, leg 2', '29 Aug 2012', true, 2, 0],
  ]);
  const replay = savedCupReplay(end, row, cup, 1);
  expect(replay.steps.map(s => s.score)).toEqual([[0, 1], [1, 0], [2, 0]]);
  expect(replay.returnLeg).toMatchObject({ qualifier: { decision: 'Through after extra time' } });
  expect(runningAggregate(replay.steps, replay.returnLeg!, 1)).toEqual([1, 1]);
  expect(runningAggregate(replay.steps, replay.returnLeg!, 2)).toEqual([2, 1]);
  expect(savedClubCampaign(end, row)?.qualified).toBe(true);
  expect(qualifying({ ...end, frenchGroupPots: 3 })).toBeUndefined();
  expect(cupCalendar([cup], 38)).toEqual([]);
});

it('links the 2012 playoff return to the groups after league game three on all twenty calendars', () => {
  for (const [index, club] of season12[2012].clubs.entries()) {
    const dates = frenchCalendar(2012, club)!.map(row => row.find(m => m.pair.includes(index))!.date);
    expect(frenchQualifyingSlots(2012, dates, 2)).toBeUndefined();
    const slots = frenchQualifyingSlots(2012, dates, 1)!;
    expect(slots).toEqual([{ qualifyingDay: '2012-08-21', frenchQualifyingAfter: 2 },
      { qualifyingDay: '2012-08-29', frenchQualifyingAfter: 3 }]);
    const matches = slots.map((slot, i) => ({
      ...slot, round: 'Playoff, leg ' + (i + 1), opponent: 'Copenhagen', home: !!i,
      goalsFor: i ? 2 : 0, goalsAgainst: i ? 0 : 1, result: i ? 'Through' : undefined,
    }));
    const record = { id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches };
    const groups = { id: 'club' as const, name: 'Champions League', result: 'Group Stage',
      matches: [{ round: 'Group stage, game 1', opponent: 'Arsenal', home: false, goalsFor: 0, goalsAgainst: 1 }] };
    const games = cupCalendar([groups, record], 38);
    expect(games.map(g => g.previous)).toEqual([null, 'qualifying:0', 'qualifying:1']);
    for (const bad of [matches.slice(0, 1), [...matches, ...matches],
      [{ ...matches[0], round: 'Third qualifying round, leg 1' }, matches[1]]]) {
      expect(cupCalendar([{ ...record, matches: bad }], 38)).toEqual([]);
    }
  }
});

// Date checks use every club's own calendar, including the two postponed games.
// The UEFA dates here come from the third-round and playoff draw slots.
it.each([
  [2013, season13[2013], [30, 6, 20, 28]], [2014, season14[2014], [30, 5, 20, 26]],
  [2015, season15[2015], [28, 4, 19, 25]], [2016, season16[2016], [27, 3, 17, 23]],
  [2017, season17[2017], [26, 2, 16, 22]],
  [2021, season21[2021], [3, 10, 17, 25]], [2022, season22[2022], [2, 9, 16, 24]],
  [2023, season23[2023], [9, 15, 23, 29]], [2024, season24[2024], [6, 13, 20, 28]],
  [2025, season25[2025], [6, 12, 20, 27]],
] as const)('places both qualifying ties around actual league games in %i', (year, season, days) => {
  const dates = days.map((day, i) => year + (year <= 2017 && !i ? '-07-' : '-08-') + String(day).padStart(2, '0'));
  expect(season.clubs).toHaveLength(year < 2023 ? 20 : 18);
  for (const [index, club] of season.clubs.entries()) {
    const league = frenchCalendar(year, club)!.map(row => row.find(m => m.pair.includes(index))!.date);
    const positions = year === 2016 ? [0, 0, 1, 2] : year <= 2017 ? [0, 0, 2, 3]
      : year === 2021 && ['Nice', 'Marseille'].includes(club) ? [0, 1, 2, 2]
      : year === 2022 && ['Lyon', 'Lorient'].includes(club) ? [0, 1, 1, 2]
        : year < 2024 ? [0, 1, 2, 3] : [0, 0, 1, 2];
    const slots = dates.map((qualifyingDay, i) => ({ qualifyingDay, frenchQualifyingAfter: positions[i] }));
    expect(frenchQualifyingSlots(year, league, 2)).toEqual(slots);
    expect(frenchQualifyingSlots(year, league, 1)).toEqual(slots.slice(0, 2));
    expect(frenchQualifyingSlots(year, league.slice(1), 2)).toBeUndefined();
    expect(frenchQualifyingSlots(year, [league[1], ...league.slice(1)], 2)).toBeUndefined();
    expect(frenchQualifyingSlots(year, [undefined, ...league.slice(1)], 2)).toBeUndefined();
    expect(frenchQualifyingSlots(year, [dates[0], ...league.slice(1)], 2)).toBeUndefined();
    const matches = slots.map((slot, i) => ({
      ...slot, round: (i < 2 ? 'Third qualifying round' : 'Playoff') + ', leg ' + (1 + i % 2),
      result: i % 2 ? 'Through' : undefined, opponent: i < 2 ? 'First' : 'Second',
      goalsFor: 1, goalsAgainst: 0, home: i % 2 === 0,
    }));
    const record = { id: 'qualifying' as const, name: 'Champions League qualifying', result: 'Through', matches };
    const schedule = cupCalendar([record], league.length);
    expect(schedule.map(game => game.afterLeague)).toEqual(positions);
    expect(schedule.map(game => game.dateLabel)).toEqual(days.map((day, i) => day + (year <= 2017 && !i ? ' Jul ' : ' Aug ') + year));
    expect(cupCalendar([record], year < 2023 ? 34 : 38)).toEqual([]);
    expect(cupCalendar([{ ...record, matches: [{ ...matches[0], qualifyingDay: undefined }, ...matches.slice(1)] }], league.length)).toEqual([]);
  }
});
