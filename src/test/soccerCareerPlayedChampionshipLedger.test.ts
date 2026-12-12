import { describe, expect, it } from 'vitest';
import { captureChampionshipPlayedBook } from '@/lib/soccerCareerPlayedLeagueBookCapture';
import { CHAMPIONSHIP_FIXTURES_2026 } from '@/data/clubManagerChampionshipFixtures2026';
import { CHAMPIONSHIP_SENIOR_SQUADS_2026 } from '@/data/clubManagerChampionshipSquads2026';
import {
  advancePlayedLeague, openPlayedLeague, playedChampionshipCalendar, playedLeagueFinalOrder, playedLeagueView,
  PLAYED_CHAMPIONSHIP_2026, readPlayedLeague, settlePlayedLeagueTiebreak, type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';

function championshipInput(): PlayedLeagueInput {
  const members = [...CHAMPIONSHIP_FIXTURES_2026.clubs].reverse().map(club => ({ club, strength: 65 }));
  return {
    league: 'Championship', championship: PLAYED_CHAMPIONSHIP_2026, year: 2026, club: 'Wolves', members, seed: 23,
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array.from({ length: 46 }, () => null) },
  };
}

describe('2026/27 played Championship ledger', () => {
  it('seals all 552 published pairings and venue slots against reload', () => {
    const input = championshipInput();
    const calendar = playedChampionshipCalendar(input.members, input.year)!;
    expect(calendar.schedule).toBe(CHAMPIONSHIP_FIXTURES_2026.key);
    expect(calendar.dates).toHaveLength(46);
    expect([...new Set(calendar.dates)].sort()).toEqual(calendar.dates);
    expect(calendar.pairs).toHaveLength(552);

    const ledger = openPlayedLeague(input)!;
    const before = playedLeagueView(ledger)!;
    expect(before.totalRounds).toBe(46);
    expect(before.rounds.map(({ matches }) => matches.map(({ home, away }) => [home, away])))
      .toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds);
    expect(before.nextOwn).toMatchObject({ home: 'Wolves', away: 'Blackburn Rovers', date: calendar.dates[0] });
    const advanced = advancePlayedLeague(ledger);
    const restored = readPlayedLeague(JSON.parse(JSON.stringify(advanced)))!;
    expect(restored).toEqual(advanced);
    expect(playedLeagueView(restored)!.nextOwn).toMatchObject({ home: 'Preston North End', away: 'Wolves', date: calendar.dates[1] });
    expect(readPlayedLeague({ ...advanced, championship: undefined })).toBeNull();

    const legacy = openPlayedLeague({ ...input, championship: undefined })!;
    expect(playedLeagueView(legacy)!.rounds.map(({ matches }) => matches.map(({ home, away }) => [home, away])))
      .not.toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds);
  });

  it('rejects a published schedule on the wrong field, year or league', () => {
    const input = championshipInput();
    const members = [{ ...input.members[0], club: 'Another club' }, ...input.members.slice(1)];
    expect(playedChampionshipCalendar(members, input.year)).toBeNull();
    expect(openPlayedLeague({ ...input, members })).toBeNull();
    expect(openPlayedLeague({ ...input, year: 2027 })).toBeNull();
    expect(openPlayedLeague({ ...input, league: 'Premier League', members: input.members.slice(0, 20),
      player: { ...input.player, appearances: input.player.appearances.slice(0, 38) } })).toBeNull();
  });

  it('restores the exact book fixture and keeps named players within proven coverage', () => {
    const input = championshipInput();
    const members = input.members.map(member => ({ ...member, tier: 4, country: 'England' }));
    const book = captureChampionshipPlayedBook('wolves-opening', 2026, members, { name: 'Test Player', position: 'ST', rating: 72 })!;
    const wolves = book.rosters.find(roster => roster.club === 'Wolves')!;
    expect(wolves.before?.date).toBe('2026-09-08');
    expect(wolves.before?.players.some(row => row[4] !== 'unknown')).toBe(false);
    expect(wolves.players.filter(row => row[4] === 'real')).toHaveLength(24);
    expect(wolves.players).toContainEqual(expect.arrayContaining(['José Sá', 'GK', 'real']));
    expect(book.rosterSnapshot).toBe('eng-championship-2026-09-08-senior-v1');
    const verified = Object.values(CHAMPIONSHIP_SENIOR_SQUADS_2026).flat().map(row => row.name).sort();
    expect(book.rosters.flatMap(roster => roster.players).filter(row => row[4] === 'real').map(row => row[1]).sort()).toEqual(verified);
    const blackburn = book.rosters.find(roster => roster.club === 'Blackburn Rovers')!;
    expect(blackburn.before?.players.every(row => row[4] === 'unknown')).toBe(true);
    expect(blackburn.players.some(row => row[4] === 'unknown')).toBe(true);
    expect(blackburn.players.some(row => row[4] === 'real')).toBe(true);
    expect(openPlayedLeague({ ...input, book: { ...book, rosters: [...book.rosters].reverse() } })).toBeNull();

    const start = advancePlayedLeague(openPlayedLeague({ ...input, book })!);
    const saved = JSON.parse(JSON.stringify(start));
    const expected = playedLeagueView(start)!;
    const actual = playedLeagueView(readPlayedLeague(saved)!)!;
    const first = expected.rounds[0].matches[0];
    const match = actual.book!.fixture(first.id);
    expect(match).toEqual(expected.book!.fixture(first.id));
    expect(match).toMatchObject({ played: true, home: { club: 'Wolves' }, away: { club: 'Blackburn Rovers' } });
    expect(actual.book!.leaders().matches).toBe(12);
    let season = start;
    for (let i = 1; i < 5; i++) season = advancePlayedLeague(season);
    const beforeRegister = playedLeagueView(season)!;
    expect(beforeRegister.book!.leaders().matches).toBe(60);
    const pendingFixture = beforeRegister.nextOwn!;
    const preview = beforeRegister.book!.fixture(pendingFixture.id)!;
    expect(preview).toMatchObject({ date: '2026-09-08', played: false, home: { club: 'Wolves' } });
    expect(preview.home.starters.some(player => player.identity === 'real')).toBe(true);
    expect(beforeRegister.book!.leaders().matches).toBe(60);
    for (let i = 5; i < 46; i++) season = advancePlayedLeague(season);
    const full = playedLeagueView(readPlayedLeague(JSON.parse(JSON.stringify(season)))!)!;
    expect(full.roundsPlayed).toBe(46);
    expect(full.book!.leaders().matches).toBe(552);
    const final = full.rounds[45].matches.at(-1)!;
    const report = full.book!.fixture(final.id)!;
    expect(report).toMatchObject({ played: true, home: { club: final.home }, away: { club: final.away } });
    expect(report.goals).toHaveLength(final.homeGoals! + final.awayGoals!);
  });

  it('settles an exact tie for third and fourth before committing play-off seeds', () => {
    const input = championshipInput();
    const ledger = openPlayedLeague(input)!;
    const order = new Map(input.members.map(({ club }, index) => [club, index === 3 ? 2 : index]));
    const rounds = playedLeagueView(ledger)!.rounds.map(({ matches }) => {
      const scores = matches.map(({ home, away }): [number, number] => {
        const difference = order.get(home)! - order.get(away)!;
        return [Number(difference < 0), Number(difference > 0)];
      });
      const ownIndex = matches.findIndex(({ home, away }) => home === input.club || away === input.club);
      const goals = scores[ownIndex].flatMap((count, index) => Array.from({ length: count }, () => ({
        minute: 25, side: index === 0 ? 'home' as const : 'away' as const,
      })));
      return { scores, goals, appearance: null };
    });
    const completed = { ...ledger, rounds };
    const view = playedLeagueView(completed)!;
    expect(view.tiebreak).toMatchObject({ clubs: [input.members[2].club, input.members[3].club], firstPlace: 3, lastPlace: 4 });
    expect(playedLeagueFinalOrder(completed)).toBeNull();
    const settled = settlePlayedLeagueTiebreak(completed, view.tiebreak!.id);
    expect(playedLeagueView(settled)!.table.slice(0, 8).map(({ place }) => place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(playedLeagueFinalOrder(readPlayedLeague(JSON.parse(JSON.stringify(settled)))!)).toHaveLength(24);
  });
});
