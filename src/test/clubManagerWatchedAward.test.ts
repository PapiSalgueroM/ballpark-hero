import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import {
  ballonDorWatch, evalWorldUcl, finishSeason, leagueBoardsOf, loadCareer, playNextEntry, saveCareer, startCareer, startNextSeason,
  SAVE_KEY, uclClubCountry, withLegacyFullbackSelection, type CareerState,
} from '@/lib/clubManager';
import { leaders } from '@/lib/clubManagerLeagueBoards';
import { saveFence } from '@/lib/saveFence';
import { hash32, mulberry32 } from '@/lib/leagueCore';
import { swissSlate } from '@/lib/leagueSlate';

function stream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// These award scenarios start on the fixture order held by an older save.
function restoreDraws(career: CareerState): CareerState {
  const worldComps = { ...career.worldComps };
  for (const comp of ['ucl', 'uel'] as const) {
    const held = worldComps[comp];
    if (held?.f !== 'l36') continue;
    const countries = held.clubs.map(club => uclClubCountry(career, club));
    const original = swissSlate({
      pots: [0, 1, 2, 3].map(pot => Array.from({ length: 9 }, (_, i) => pot * 9 + i)),
      assoc: countries.map(country => countries.indexOf(country)),
    }, mulberry32(hash32(held.seed, 1)));
    if (!original) throw new Error('Missing archived league phase');
    const fx = original.matches.map(([home, away, day]) => day * 1296 + home * 36 + away).sort((a, b) => a - b);
    worldComps[comp] = { ...held, fx };
  }
  return loadCareer(JSON.stringify({ ...career, worldComps }))!;
}

function completedSeason(club: string, seed = 2, legacyGroup = false): CareerState {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 15));
  const random = vi.spyOn(Math, 'random').mockImplementation(stream(seed));
  let career = startCareer(club, 'now', undefined, undefined, undefined, undefined, legacyGroup ? { noWorldComps: true } : undefined);
  if (legacyGroup) {
    career = loadCareer(JSON.stringify(career))!;
    expect(career.uclGroup?.opponents).toHaveLength(3);
  } else {
    career = restoreDraws(career);
  }
  for (let count = 0; career.week < career.calendar.length && count < 150; count++) {
    const next = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
    expect(next.week).toBeGreaterThan(career.week);
    career = next;
  }
  expect(career.week).toBe(career.calendar.length);
  expect(career.sacked).toBe(false);
  random.mockImplementation(stream(51));
  return career;
}

// Complete pre-award saves from the original scenarios at 750017699 (#1191).
// Recorded with JSON.stringify(completedSeason(club, seed, legacyGroup))
// immediately before finishSeason. Updated squads, injuries and XI selection
// change who reaches a final today. Keep that live path under test below too.
const archive = JSON.parse(readFileSync('src/test/fixtures/clubManagerCupSeasons1191.json', 'utf8')) as Record<number, CareerState>;

function archivedSeason(club: string, seed: number): CareerState {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 15));
  vi.spyOn(Math, 'random').mockImplementation(stream(51));
  const career = loadCareer(JSON.stringify(archive[seed]))!;
  expect(career.clubName).toBe(club);
  expect(career.week).toBe(career.calendar.length);
  expect(career.sacked).toBe(false);
  expect(career.pendingSummary).toBeFalsy();
  return career;
}

afterEach(() => {
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
});

it('considers the watched Champions League winner when settling the simulated Ballon d’Or', () => {
  const career = archivedSeason('Everton', 2);
  expect(career.uclGroup).toBeNull();
  expect(career.uclBracket?.find(tie => tie.round === 'F')?.winner).toBeFalsy();
  expect(evalWorldUcl(career)).toMatchObject({ done: true, winner: 'Bayern Munich' });
  const { state, summary } = finishSeason(career);
  expect(ballonDorWatch(career, 1)[0]).toMatchObject(summary.ballonDor!);
  const shortlist = summary.ballonDorShortlist!;
  expect(shortlist).toHaveLength(10);
  expect(shortlist[0]).toMatchObject(summary.ballonDor!);
  expect(shortlist.every(row => row.evidence.some(item => item.kind === 'league-performance' || item.kind === 'cup-goals'))).toBe(true);
  for (const row of shortlist.filter(row => row.evidence.some(item => item.kind === 'watched-ucl' && item.stage === 'winner'))) {
    expect(row.club).toBe('Bayern Munich');
  }
  expect(shortlist.flatMap(row => row.evidence)).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'league-winner' }),
    expect.objectContaining({ kind: 'league-performance' }),
  ]));
  expect(shortlist.map(row => row.score)).toEqual(shortlist.map(row => row.score).sort((a, b) => b - a));
  expect(new Set(shortlist.map(row => row.club + '|' + row.name)).size).toBe(10);
  expect(state.history.at(-1)?.ballonDorShortlist).toEqual(shortlist);
  const clubAward = summary.clubSeasonAward!;
  const clubs = [clubAward.winner, ...(clubAward.runnersUp ?? [])];
  expect(clubs).toHaveLength(5);
  expect(new Set(clubs.map(row => row.club)).size).toBe(5);
  expect(clubs.map(row => row.points)).toEqual(clubs.map(row => row.points).sort((a, b) => b - a));
  expect(clubs.find(row => row.club === 'Bayern Munich')?.evidence).toContainEqual({
    kind: 'watched-ucl', stage: 'winner', points: 8,
  });
  expect(clubs.every(row => row.points === row.evidence.reduce((sum, item) => sum + item.points, 0))).toBe(true);
  expect(state.history.at(-1)?.clubSeasonAward).toEqual(clubAward);
  expect(finishSeason({ ...state, worldComps: undefined }).summary.clubSeasonAward).toEqual(clubAward);
  const keeperRows = leaders(leagueBoardsOf(career)!.input, 'sheets', 5);
  expect(summary.awards?.gloveShortlist?.map(row => row.slice(0, 3))).toEqual(keeperRows.map(row => [row.name, row.club, row.n]));
  expect(summary.awards?.gloveShortlist?.[0]).toEqual(summary.awards?.glove);
  expect(saveCareer(state)).toBe(true);
  expect(loadCareer()?.pendingSummary?.ballonDor).toEqual(summary.ballonDor);
  expect(loadCareer()?.pendingSummary?.ballonDorShortlist).toEqual(shortlist);
  expect(loadCareer()?.history.at(-1)?.ballonDorShortlist).toEqual(shortlist);
  expect(loadCareer()?.pendingSummary?.clubSeasonAward).toEqual(clubAward);
  expect(loadCareer()?.history.at(-1)?.awards?.gloveShortlist).toEqual(summary.awards?.gloveShortlist);
  expect(startNextSeason(state).history.at(-1)?.ballonDorShortlist).toEqual(shortlist);
  expect(startNextSeason(state).history.at(-1)?.clubSeasonAward).toEqual(clubAward);
  vi.mocked(Math.random).mockImplementation(stream(582));
  const rerun = finishSeason(career).summary;
  expect(rerun.ballonDorShortlist).toEqual(shortlist);
  expect(rerun.clubSeasonAward).toEqual(clubAward);
  vi.mocked(Math.random).mockImplementation(stream(582));
  const withoutWatch = finishSeason({ ...career, worldComps: { ...career.worldComps, ucl: undefined } });
  expect(withoutWatch.summary.clubSeasonAward!.winner).not.toEqual(clubAward.winner);
  expect(withoutWatch.summary.clubSeasonAward!.winner.evidence.every(row => row.kind === 'league-winner')).toBe(true);
  expect(withoutWatch.state.table).toEqual(state.table);
  expect(withoutWatch.state.resultLog).toEqual(state.resultLog);
}, 20000);

it('keeps five completed shortlists and the older winner without padding a sparse season', () => {
  const initial = completedSeason('Everton');
  const one = finishSeason(initial).state.history.at(-1)!;
  const spanish = initial.world!.laliga;
  const sparse = {
    ...initial, season: 6, worldComps: undefined,
    world: { laliga: { ...spanish, table: spanish.table.map((row, i) => i === 0 ? { ...row, w: row.w - 1 } : row) } },
    uclBracket: [{ round: 'F' as const, slot: 0, home: 'Synthetic Club', away: 'Arsenal', homeGoals: null, awayGoals: null, winner: null, mine: false }],
    leagueBook: undefined, scorerRace: [], domesticCupScorers: undefined, uclScorers: undefined, departedLeagueLines: undefined, squad: initial.squad.map(p => ({ ...p, comp: undefined })),
    history: Array.from({ length: 5 }, (_, i) => ({ ...one, season: i + 1 })),
  };
  const { state, summary } = finishSeason(sparse);
  expect(summary.ballonDorShortlist).toBeUndefined();
  expect(summary.ballonDor).toBeNull();
  expect(summary.clubSeasonAward).toEqual({
    leagues: 1,
    winner: { club: summary.champion, points: 4, evidence: [{ kind: 'league-winner', league: 'Premier League', points: 4 }] },
  });
  expect(summary.awards?.gloveShortlist).toBeUndefined();
  expect(state.history.slice(1, 5).map(row => row.clubSeasonAward)).toEqual(Array(4).fill(one.clubSeasonAward));
  expect(state.history[0].clubSeasonAward).toEqual({ leagues: one.clubSeasonAward!.leagues, winner: one.clubSeasonAward!.winner });
  expect(state.history[0].awards?.gloveShortlist).toBeUndefined();
  expect(state.history[0].awards?.glove).toEqual(one.awards?.glove);
  expect(state.history.slice(1, 5).map(row => row.awards?.gloveShortlist)).toEqual(Array(4).fill(one.awards?.gloveShortlist));
  expect(state.history.filter(row => row.ballonDorShortlist).map(row => row.season)).toEqual([2, 3, 4, 5]);
  expect(state.history[0].ballonDor).toEqual(one.ballonDor);
  expect(state.history[0].ballonDorShortlist).toBeUndefined();
  expect(sparse.history[0].ballonDorShortlist).toEqual(one.ballonDorShortlist);
  expect(finishSeason({ ...sparse, uclBracket: [{ ...sparse.uclBracket[0], homeGoals: 2, awayGoals: 1, winner: 'Synthetic Club' }] })
    .summary.clubSeasonAward).toEqual(summary.clubSeasonAward);
}, 20000);

it('still uses the winner of a final the managed club played', () => {
  const career = archivedSeason('Real Madrid', 1);
  expect(career.uclGroup?.opponents).toHaveLength(3);
  expect(career.uclBracket?.find(tie => tie.round === 'F')).toMatchObject({ mine: true, winner: 'Barcelona' });
  expect(evalWorldUcl(career)).toBeNull();
  const { summary } = finishSeason(career);
  expect(ballonDorWatch(career, 1)[0]).toMatchObject(summary.ballonDor!);
  expect(summary.ballonDorShortlist?.[0]).toMatchObject(summary.ballonDor!);
  const europeanGoals = summary.ballonDorShortlist!.flatMap(row => row.evidence).filter(item => item.kind === 'cup-goals' && item.competition === 'ucl');
  expect(europeanGoals.length).toBeGreaterThan(0);
  const clubAward = summary.clubSeasonAward!;
  const clubs = [clubAward.winner, ...(clubAward.runnersUp ?? [])];
  expect(clubs.find(row => row.club === 'Barcelona')?.evidence).toContainEqual({
    kind: 'played-ucl', stage: 'winner', points: 8,
  });
  const partial = { ...career, week: 0 };
  expect(finishSeason(partial).summary.clubSeasonAward).toBeUndefined();
}, 20000);

it.each([
  { club: 'Real Madrid', seed: 4, kind: 'played-ucl' },
  { club: 'Everton', seed: 25, kind: 'watched-ucl' },
])('credits the same modern champion correctly from the $club career', ({ club, seed, kind }) => {
  const career = archivedSeason(club, seed);
  const saved = loadCareer(JSON.stringify(career))!;
  const field = evalWorldUcl(saved)!;
  expect(field).toMatchObject({ done: true, winner: 'Real Madrid', f: 'l36' });
  const finalNight = field.nights.findIndex(n => n.stage === 'F');
  if (kind === 'played-ucl') {
    expect(saved.worldComps?.ucl?.me).toBe(club);
    expect(saved.worldComps?.ucl?.mine?.[finalNight]).toEqual({ h: 1, a: 0 });
    expect(saved.resultLog).toContainEqual(expect.objectContaining({ competition: 'uclKo', opp: 'Barcelona', score: '1-0' }));
  } else {
    expect(saved.worldComps?.ucl?.mine?.[finalNight]).toBeUndefined();
  }
  const { summary, state } = finishSeason(saved);
  const clubs = [summary.clubSeasonAward!.winner, ...(summary.clubSeasonAward!.runnersUp ?? [])];
  const winner = clubs.find(row => row.club === 'Real Madrid')!;
  expect(winner.evidence).toContainEqual({ kind, stage: 'winner', points: 8 });
  const madrid = summary.ballonDorShortlist!.filter(row => row.club === 'Real Madrid');
  for (const row of madrid) expect(row.evidence).toContainEqual({ kind, stage: 'winner' });
  expect(summary.ballonDorShortlist!.every(row => row.evidence.some(item => item.kind === 'league-performance' || item.kind === 'cup-goals'))).toBe(true);
  expect(state.history.at(-1)?.clubSeasonAward).toEqual(summary.clubSeasonAward);
  expect(state.history.at(-1)?.ballonDorShortlist).toEqual(summary.ballonDorShortlist);
}, 20000);

it('keeps the award already recorded in a legacy season summary', () => {
  const { state: career } = finishSeason(completedSeason('Everton'));
  const legacyAward = { name: 'Alexander Isak', club: 'Liverpool' };
  const oldLeagueAwards = { ...career.pendingSummary!.awards!, gloveShortlist: undefined };
  const legacy = { ...career, pendingSummary: { ...career.pendingSummary!, ballonDor: legacyAward, ballonDorShortlist: undefined,
    clubSeasonAward: undefined, awards: oldLeagueAwards },
    history: career.history.map(row => ({ ...row, ballonDorShortlist: undefined, clubSeasonAward: undefined, awards: oldLeagueAwards })) };
  localStorage.setItem(SAVE_KEY, JSON.stringify(legacy));
  expect(loadCareer()?.pendingSummary?.ballonDor).toEqual(legacyAward);
  expect(loadCareer()?.pendingSummary?.ballonDorShortlist).toBeUndefined();
  expect(loadCareer()?.pendingSummary?.clubSeasonAward).toBeUndefined();
  expect(loadCareer()?.history.at(-1)?.ballonDorShortlist).toBeUndefined();
  expect(loadCareer()?.history.at(-1)?.clubSeasonAward).toBeUndefined();
  expect(loadCareer()?.history.at(-1)?.awards?.glove).toEqual(oldLeagueAwards?.glove);
  expect(loadCareer()?.history.at(-1)?.awards?.gloveShortlist).toBeUndefined();
  expect(JSON.parse(localStorage.getItem(SAVE_KEY)!).pendingSummary.ballonDor).toEqual(legacyAward);
  const repeated = finishSeason(loadCareer()!).summary;
  expect(repeated.ballonDor).toEqual(legacyAward);
  expect(repeated.ballonDorShortlist).toBeUndefined();
  expect(repeated.clubSeasonAward).toBeUndefined();
}, 20000);

it.each([
  { club: 'Everton', seed: 2, legacy: false },
  { club: 'Real Madrid', seed: 1, legacy: true },
  { club: 'Real Madrid', seed: 4, legacy: false },
  { club: 'Everton', seed: 25, legacy: false },
])('settles the actual final from a new $club save at seed $seed', ({ club, seed, legacy }) => {
  const career = completedSeason(club, seed, legacy);
  const saved = loadCareer(JSON.stringify(career))!;
  const cup = evalWorldUcl(saved);
  const final = legacy ? saved.uclBracket?.find(tie => tie.round === 'F')
    : cup?.ties.find(tie => tie.round === 'F');
  expect(final?.winner).toBeTruthy();
  expect([final!.home, final!.away]).toContain(final!.winner);
  const played = final!.home === club || final!.away === club;
  if (legacy) {
    expect(cup).toBeNull();
    expect(saved.uclBracket?.find(tie => tie.round === 'F')?.mine).toBe(played);
  } else {
    expect(cup?.done).toBe(true);
    expect(cup?.winner).toBe(final!.winner);
    const night = cup!.nights.findIndex(entry => entry.stage === 'F');
    expect(!!saved.worldComps?.ucl?.mine?.[night]).toBe(played);
  }
  const kind = played ? 'played-ucl' : 'watched-ucl';
  const { state, summary } = finishSeason(saved);
  const award = summary.clubSeasonAward!;
  const clubs = [award.winner, ...(award.runnersUp ?? [])];
  const champions = clubs.filter(row => row.evidence.some(e => 'stage' in e && e.stage === 'winner'));
  expect(champions.map(row => row.club)).toEqual([final!.winner]);
  expect(champions[0].evidence).toContainEqual({ kind, stage: 'winner', points: 8 });
  expect(ballonDorWatch(saved, 1)[0]).toMatchObject(summary.ballonDor!);
  expect(summary.ballonDorShortlist).toHaveLength(10);
  for (const row of summary.ballonDorShortlist!) {
    const credit = row.evidence.filter(item => 'stage' in item && item.stage === 'winner');
    expect(credit).toEqual(row.club === final!.winner ? [{ kind, stage: 'winner' }] : []);
  }
  expect(loadCareer(JSON.stringify(state))!.pendingSummary?.clubSeasonAward).toEqual(award);
}, 60000);

it('labels a legacy final as watched when our team exited before the final', () => {
  const career = withLegacyFullbackSelection(() => completedSeason('Real Madrid', 1, true));
  const final = career.uclBracket?.find(tie => tie.round === 'F');
  expect(final).toMatchObject({ mine: false, winner: 'PSG' });
  const results = finishSeason(career).summary.clubSeasonAward!;
  const champion = [results.winner, ...(results.runnersUp ?? [])].find(row => row.club === final!.winner);
  expect(champion?.evidence).toContainEqual({ kind: 'watched-ucl', stage: 'winner', points: 8 });
}, 60000);
