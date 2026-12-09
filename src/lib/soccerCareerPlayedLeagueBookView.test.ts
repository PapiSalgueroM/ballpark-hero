import { expect, it } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { daysBetween, parseIsoDate } from './calDate';
import { capturePlayedBook } from './soccerCareerPlayedLeagueBookCapture';
import { PLAYED_PREMIER_DEPTH_V1 } from './soccerCareerPlayedLeagueBook';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague, resolvePlayedLeagueGoal,
  settlePlayedLeagueTiebreak, PLAYED_PREMIER_SCORING_2026_V1, type PlayedLeague, type PlayedLeagueInput,
} from './soccerCareerPlayedLeague';

const members = PREMIER_FIXTURES_2026.clubs.map((club, index) => ({
  club, strength: 52 + index, tier: index < 6 ? 1 : 2, country: 'England',
}));
const avatar = { name: 'Player Career', position: 'CM', rating: 77 };

function input(year: number): PlayedLeagueInput {
  return {
    league: 'Premier League', club: 'Chelsea', members, year, seed: 81, scoring: PLAYED_PREMIER_SCORING_2026_V1,
    player: {
      position: avatar.position, goalShare: 0.35, assistShare: 0.35,
      appearances: Array.from({ length: 38 }, (_, round) => round % 4 === 0 ? null : { onAt: 1, offAt: 91 }),
    },
  };
}

function finish(open: PlayedLeague): PlayedLeague {
  let league = open;
  while (league.rounds.length < 38) {
    const next = league.pending
      ? resolvePlayedLeagueGoal(league, league.pending.id, 'fast') : advancePlayedLeague(league);
    expect(next).not.toBe(league);
    league = next;
  }
  let tie = playedLeagueView(league)?.tiebreak;
  while (tie) {
    league = settlePlayedLeagueTiebreak(league, tie.id);
    tie = playedLeagueView(league)?.tiebreak;
  }
  return league;
}

it('keeps one score and time ledger across the entire played season and reloads all match credits', () => {
  const fixture = input(2028);
  const manifest = capturePlayedBook('book save', fixture.year, members, avatar)!;
  const marked = openPlayedLeague({ ...fixture, book: manifest })!;
  const noBook = openPlayedLeague(fixture)!;
  expect(marked.edition).toBe(noBook.edition);
  const first = playedLeagueView(marked)!;
  expect(first.book?.fixture(first.nextOwn!.id)).toMatchObject({ played: false, date: first.nextOwn!.date, goals: [] });
  const closed = finish(marked);
  const reopened = readPlayedLeague(JSON.parse(JSON.stringify(closed)))!;
  const final = playedLeagueView(reopened)!;
  const closedLegacy = finish(noBook);
  const legacy = playedLeagueView(closedLegacy)!;
  expect(final.table).toEqual(legacy.table);
  expect(final.stats).toEqual(legacy.stats);
  expect(reopened.rounds).toEqual(closedLegacy.rounds);
  const board = final.book!.leaders();
  expect(board.matches).toBe(380);
  expect(board.named + board.unnamed + board.ownGoals).toBe(final.table.reduce((sum, row) => sum + row.goalsFor, 0));
  for (const match of final.rounds.flatMap(round => round.matches)) {
    const report = final.book!.fixture(match.id)!;
    expect(report.played).toBe(true);
    expect(report.goals).toHaveLength(match.homeGoals! + match.awayGoals!);
    expect(report.home.starters).toHaveLength(11);
    expect(report.away.starters).toHaveLength(11);
    if (match.goals) expect(report.goals.map(({ minute, side }) => ({ minute, side })))
      .toEqual(match.goals.map(({ minute, side }) => ({ minute, side })));
  }
  const damaged = structuredClone(closed);
  Object.assign(damaged.book!.rosters[0].players[0], { 1: 'Wrong saved name' });
  expect(readPlayedLeague(damaged)).toBeNull();
});

it('uses the published venue and holds September identities until the opening roster date', () => {
  const fixture = input(2026);
  const manifest = capturePlayedBook('opening field', fixture.year, members, avatar)!;
  expect(manifest.schedule).toBe('published-2026-27-pairs-v1');
  const league = openPlayedLeague({ ...fixture, book: manifest })!;
  const first = playedLeagueView(league)!;
  expect(first.rounds[0].matches.map(({ home, away }) => [home, away])).toEqual(PREMIER_FIXTURES_2026.rounds[0]);
  const opening = first.book!.fixture(first.nextOwn!.id)!;
  const team = first.nextOwn!.home === 'Chelsea' ? opening.home : opening.away;
  expect(opening.date < '2026-09-03').toBe(true);
  expect(team.starters.every(player => player.identity === 'unknown')).toBe(true);
  const closed = playedLeagueView(finish(league))!;
  const fromSeptember = closed.rounds.flatMap(round => round.matches).find(match =>
    (match.home === 'Chelsea' || match.away === 'Chelsea') && match.date! >= '2026-09-03')!;
  const report = closed.book!.fixture(fromSeptember.id)!;
  const after = fromSeptember.home === 'Chelsea' ? report.home : report.away;
  expect(after.starters.some(player => player.identity === 'real')).toBe(true);
});

it('carries an active injury only for a returning identity and resets its workload', () => {
  const first = capturePlayedBook('book save', 2028, members, avatar)!;
  const next = capturePlayedBook('book save', 2029, members, avatar)!;
  const nextKeys = new Set(next.rosters[0].players.map(row => row[0]));
  const returning = first.rosters[0].players.find(row => nextKeys.has(row[0]))!;
  const injuredOn = '2029-05-15';
  const returnDate = '2029-09-04';
  const days = daysBetween(parseIsoDate(injuredOn), parseIsoDate(returnDate)) - 1;
  const book = capturePlayedBook('book save', 2029, members, avatar, [
    [returning[0], injuredOn, 90, { injuredOn, returnDate, days }],
    ['departed', injuredOn, 90, { injuredOn, returnDate, days }],
  ])!;
  expect(book.carry).toEqual([[returning[0], injuredOn, 0, { injuredOn, returnDate, days }]]);
  const league = openPlayedLeague({ ...input(2029), book })!;
  expect(playedLeagueView(league)?.book?.leaders().matches).toBe(0);
});

it('adds the verified three-club roster only to the pinned edition and after opening registration', () => {
  const before = capturePlayedBook('club coverage', 2026, members, avatar)!;
  const book = capturePlayedBook('club coverage', 2026, members, avatar, [], PLAYED_PREMIER_DEPTH_V1)!;
  for (const club of ['Arsenal', 'Manchester City', 'Liverpool']) {
    const slot = members.findIndex(member => member.club === club);
    expect(before.rosters[slot].players.every(row => row[4] === 'unknown')).toBe(true);
    expect(book.rosters[slot].before?.date).toBe('2026-09-03');
    expect(book.rosters[slot].before?.players.every(row => row[4] === 'unknown')).toBe(true);
    expect(book.rosters[slot].players.every(row => row[4] === 'real')).toBe(true);
  }
  const league = openPlayedLeague({ ...input(2026), book })!;
  expect(playedLeagueView(league)?.book?.depth).toBe(PLAYED_PREMIER_DEPTH_V1);
  const corrupted = { ...book, depth: 'depth-from-another-season' } as unknown as typeof book;
  expect(openPlayedLeague({ ...input(2026), book: corrupted })).toBeNull();
});
