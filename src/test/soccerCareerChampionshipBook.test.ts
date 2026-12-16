import { expect, it, vi } from 'vitest';
import {
  advanceCareerPlayedLeague, advanceProSeason, FALLBACK_CLUBS, initCareer, readCareerPlayedLeagueView,
  readPendingPlayedLeague, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { PLAYED_CHAMPIONSHIP_2026 } from '@/lib/soccerCareerPlayedLeague';
import { advancePlayedLeagueWithArchive } from '@/lib/soccerCareerPlayedLeagueEvents';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const clubs = FALLBACK_CLUBS;

function seeded<T>(seed: number, act: () => T): T {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return act(); }
  finally { random.mockRestore(); }
}

function open(name: string) {
  const team = clubs.find(club => club.name === 'Wolves')!;
  const rating = 87;
  const skills = { pace: rating, shooting: rating, passing: rating, dribbling: rating, defending: rating, physical: rating, reflexes: rating };
  const before = seeded(12334, () => initCareer(name, 'England', 'ST', '2020s', skills, rating, 2025, clubs, null, 95, null, null, team.name));
  return seeded(1388345438, () => advanceProSeason({
    ...before, phase: 'playing', age: 21, contractYearsLeft: 3, currentClub: team.name, currentLeague: team.league,
    currentClubTier: team.tier, currentClubColor: team.color, currentClubCountry: team.country,
    playedChampionship: PLAYED_CHAMPIONSHIP_2026, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026,
  }, clubs, false, false, false, true));
}

function throughRegularSeason(opening: CareerState) {
  let season = opening;
  for (let step = 0; step < 20; step++) {
    const view = readPendingPlayedLeague(season)!;
    if (view.state === 'finished') return season;
    const action: PlayedCareerAction = view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
      : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id } : { kind: 'next-decision' };
    season = advanceCareerPlayedLeague(season, clubs, action);
  }
  throw new Error('regular season did not settle');
}

function settlePlayoffs(opening: CareerState, choice: 'positive' | 'balanced') {
  let season = opening;
  for (let step = 0; step <= 4; step++) {
    const match = readPendingPlayedLeague(season)!.championshipPlayoff!.nextOwn;
    if (!match) return season;
    season = advanceCareerPlayedLeague(season, clubs, {
      kind: 'championship-playoff', id: match.id, choice: match.minutes > 0 ? choice : 'balanced',
    });
  }
  throw new Error('play-offs did not settle');
}

it('books all seven knockout scores and team sheets while regular scoring remains 552 matches', () => {
  const held = throughRegularSeason(open('Championship Match Book 8'));
  const before = readPendingPlayedLeague(held)!;
  const next = before.championshipPlayoff!.nextOwn!;
  const preview = before.book!.fixture(next.id)!;
  expect(preview).toMatchObject({ date: '2027-05-06', played: false, home: { club: next.home }, away: { club: next.away } });
  expect(preview.home.starters.some(player => player.identity === 'real')).toBe(true);
  expect(before.book!.leaders().matches).toBe(552);

  const completed = settlePlayoffs(JSON.parse(JSON.stringify(held)), 'balanced');
  const after = readPendingPlayedLeague(completed)!;
  const book = after.book!;
  const bracket = after.championshipPlayoff!;
  const reports = bracket.fixtures.map(match => book.fixture(match.id)!);
  expect(bracket.fixtures).toHaveLength(7);
  expect(book.leaders().matches).toBe(552);
  expect(book.playoffLeaders!().matches).toBe(7);
  expect(book.fixture(next.id)?.home.starters).toEqual(preview.home.starters);
  for (const [index, match] of bracket.fixtures.entries()) {
    const { home, away, goals } = reports[index];
    expect(home.club).toBe(match.home);
    expect(away.club).toBe(match.away);
    for (const [side, slot] of ['home', 'away'].entries()) {
      expect(goals.filter(event => event.side === slot)).toHaveLength(match.regulation[side] + (match.extraTime?.[side] ?? 0));
    }
  }

  const final = bracket.fixtures.at(-1)!;
  const finalReport = reports.at(-1)!;
  expect(final).toMatchObject({ stage: 'final', regulation: [1, 1], extraTime: [0, 0], penalties: [2, 4], player: { minutes: 120 } });
  expect(finalReport.away.appearances.find(row => row.player.identity === 'you')).toMatchObject({ onAt: 1, offAt: 121 });
  expect(book.playoffLeaders!().players.find(row => row.player.identity === 'you')).toMatchObject({ assists: 2 });
  expect(bracket.playerTotals.assists).toBe(2);

  const finished = seeded(972, () => advanceCareerPlayedLeague(completed, clubs, { kind: 'finish' }));
  const archived = readCareerPlayedLeagueView(JSON.parse(JSON.stringify(finished.seasons.at(-1))))!;
  expect(archived.championshipPlayoff).toEqual(bracket);
  expect(archived.book!.fixture(final.id)).toEqual(finalReport);
  expect(archived.book!.playoffLeaders!()).toEqual(book.playoffLeaders!());
});

it('carries injured players out of later play-off team sheets without mutating the regular match book', () => {
  const held = throughRegularSeason(open('Championship Match Book 1'));
  const before = readPendingPlayedLeague(held)!;
  const regular = before.book!.leaders();
  const settled = readPendingPlayedLeague(settlePlayoffs(held, 'positive'))!;
  const reports = settled.championshipPlayoff!.fixtures.map(match => settled.book!.fixture(match.id)!);
  const opener = reports.find(report => report.home.club === 'Wolves' && report.away.club === 'Birmingham City')!;
  const injury = opener.injuries.find(player => player.club === 'Birmingham City')!;
  const later = reports.find(report => report.date > opener.date && report.date < injury.returnDate
    && (report.home.club === injury.club || report.away.club === injury.club))!;
  const side = later.home.club === injury.club ? later.home : later.away;
  expect(side.unavailable).toContainEqual(expect.objectContaining({ id: injury.player.id, returnDate: injury.returnDate }));
  expect(side.starters.some(player => player.id === injury.player.id)).toBe(false);
  expect(side.bench.some(player => player.id === injury.player.id)).toBe(false);
  expect(settled.book!.leaders()).toEqual(regular);
  expect(before.book!.playoffLeaders!().matches).toBe(0);
});

it('records only accepted play-off decisions as postseason events and keeps them after season finish', () => {
  const input = throughRegularSeason(open('Championship Match Book 8'));
  const opening = serializeSoccerCareerSave(input, 1);
  const world = vi.fn(() => 'promotion-world');
  const edition = input.pendingPlayedLeague!.ledger.edition;
  const submit = (career: CareerState, action: PlayedCareerAction) =>
    advancePlayedLeagueWithArchive(career, clubs, { edition, afterRound: 46, action }, world);
  let state = input;

  for (let round = 47; round <= 50; round++) {
    const view = readPendingPlayedLeague(state)!;
    const pending = view.championshipPlayoff!.nextOwn!;
    const date = view.book!.fixture(pending.id)!.date;
    const action = { kind: 'championship-playoff', id: pending.id, choice: 'balanced' } as const;
    const rejected = submit(state, { ...action, id: 'another-fixture' });
    expect(rejected).toBe(state);
    const accepted = submit(state, action);
    const match = readPendingPlayedLeague(accepted)!.championshipPlayoff!.fixtures.find(row => row.id === pending.id)!;
    const [homeScore, awayScore] = match.regulation.map((goals, side) => goals + (match.extraTime?.[side] ?? 0));
    const event = accepted.playedMatchArchive!.events.at(-1)!;
    expect(accepted.playedMatchArchive!.events).toHaveLength(round - 46);
    expect(event).toMatchObject({
      worldId: 'promotion-world', subject: { kind: 'match', id: pending.id },
      source: { action: action.kind, rulesetVersion: 'championship-played-2026-v1', commandId: expect.stringContaining(`after-46:${action.kind}:${pending.id}`) },
      timestamp: { season: 2026, round, date },
      payload: { stage: 'postseason', round, date, home: match.home, away: match.away, homeScore, awayScore },
    });
    expect(submit(accepted, action)).toBe(accepted);
    state = parseSoccerCareerSave(serializeSoccerCareerSave(accepted, 1)) as CareerState;
  }

  const archivedEvents = state.playedMatchArchive!.events;
  expect(archivedEvents.at(-1)!.payload).toMatchObject({ homeScore: 1, awayScore: 1 });
  expect(readPendingPlayedLeague(state)!.championshipPlayoff!.fixtures.at(-1)!.penalties).toEqual([2, 4]);
  const finished = seeded(972, () => submit(state, { kind: 'finish' }));
  const reloaded = parseSoccerCareerSave(serializeSoccerCareerSave(finished, 1)) as CareerState;
  expect(reloaded.playedMatchArchive!.events).toEqual(archivedEvents);
  expect(readCareerPlayedLeagueView(reloaded.seasons.at(-1)!)!.championshipPlayoff!.winner).toBe('Wolves');
  expect(serializeSoccerCareerSave(input, 1) === opening).toBe(true);
  expect(world).toHaveBeenCalledTimes(1);
});
