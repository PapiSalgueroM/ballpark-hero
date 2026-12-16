import { describe, expect, it } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { advanceNbaSharedSeason, createNbaSharedSeason, nbaSharedCompletedMatches } from '@/lib/nbaSharedSeason';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueCompletedMatches, playedLeagueView,
} from '@/lib/soccerCareerPlayedLeague';
import { capturePlayedBook } from '@/lib/soccerCareerPlayedLeagueBookCapture';
import { indexCompletedMatches, readCompletedMatchOutcomes } from '@/lib/simulationMatchArchive';
import { readSimulationCompetitionRules } from '@/lib/simulationCompetitionRules';

describe('shared completed match archive', () => {
  it('reads the completed soccer matchday from an older save and excludes the next matchday', () => {
    const opened = openPlayedLeague({
      league: 'Premier League', year: 2028, club: 'Club 0', seed: 28,
      members: Array.from({ length: 20 }, (_, index) => ({ club: 'Club ' + index, strength: 67 - index })),
      player: { position: 'CM', goalShare: 0, assistShare: 0, appearances: Array.from({ length: 38 }, () => null) },
    })!;
    const settled = advancePlayedLeague(opened);
    const bytes = JSON.stringify(settled);
    const reloaded = JSON.parse(bytes) as typeof settled;
    const view = playedLeagueView(reloaded)!;
    const matches = view.rounds.slice(0, 2).flatMap(round => round.matches);
    const archive = playedLeagueCompletedMatches(view, matches);

    expect(archive.size).toBe(10);
    for (const [index, row] of view.rounds[0].matches.entries()) {
      const result = archive.get(row.id);
      const [homeScore, awayScore] = settled.rounds[0].scores[index];
      expect(result).toMatchObject({
        kind: 'MatchCompleted', version: 1, homeScore, awayScore, home: row.home, away: row.away,
        id: row.id, stage: 'regular', round: 1,
        edition: { sport: 'soccer', competition: 'premier-league', startYear: 2028 },
      });
      expect(result).not.toHaveProperty('date');
      expect(result?.edition).not.toHaveProperty('worldId');
    }
    expect(archive.has(view.rounds[1].matches[0].id)).toBe(false);
    expect(JSON.stringify(reloaded)).toBe(bytes);
  });

  it('preserves the dated Premier League match book and its original calendar', () => {
    const year = 2028;
    const members = PREMIER_FIXTURES_2026.clubs.map((club, index) => ({
      club, strength: 52 + index, tier: index < 6 ? 1 : 2, country: 'England',
    }));
    const avatar = { name: 'Archive Test', position: 'CM', rating: 77 };
    const book = capturePlayedBook('dated archive', year, members, avatar)!;
    const opened = openPlayedLeague({
      league: 'Premier League', year, club: 'Chelsea', members, seed: 81, book,
      player: { position: avatar.position, goalShare: 0, assistShare: 0, appearances: Array.from({ length: 38 }, () => null) },
    })!;
    const settled = advancePlayedLeague(opened);
    const view = playedLeagueView(JSON.parse(JSON.stringify(settled)))!;
    const slate = view.rounds[0].matches;
    const archive = playedLeagueCompletedMatches(view, slate);

    expect(archive.size).toBe(10);
    for (const row of slate) {
      expect(archive.get(row.id)?.date).toBe('2028-08-26');
      expect(view.book?.fixture(row.id)?.date).toBe(archive.get(row.id)?.date);
    }
  });

  it('indexes the NBA regular season and postseason from the saved scoreboard, including nonfeatured clubs', () => {
    const source = createNbaSharedSeason({ name: 'Archive Test', position: 'G', team: 'OKC', seed: 1956 });
    const finished = advanceNbaSharedSeason(advanceNbaSharedSeason(source, 41));
    const bytes = JSON.stringify(finished);
    const reloaded = JSON.parse(bytes) as typeof finished;
    const archive = nbaSharedCompletedMatches(reloaded);
    expect(archive.size).toBe(finished.results.length);
    expect([...archive.values()].filter(result => result.stage === 'regular')).toHaveLength(1230);
    expect([...archive.values()].some(result => result.stage === 'postseason')).toBe(true);
    const featured = finished.games[0];
    expect(archive.get(featured.id)).toMatchObject({
      edition: { sport: 'basketball', competition: 'nba', startYear: source.league.season, worldId: source.id },
      id: featured.id, home: featured.box.home.team, away: featured.box.away.team,
      homeScore: featured.box.home.pts, awayScore: featured.box.away.pts,
    });
    const otherClub = finished.results.find(row => row.home !== source.team && row.away !== source.team)!;
    expect(archive.get(otherClub.id)).toMatchObject({ homeScore: otherClub.homePoints, awayScore: otherClub.awayPoints });
    expect(archive.get(featured.id)).not.toHaveProperty('date');
    expect([...nbaSharedCompletedMatches(finished)]).toEqual([...archive]);
    expect(JSON.stringify(reloaded)).toBe(bytes);
  });

  it('preserves a supplied fixture date and a goalless draw, and refuses duplicate or half-settled scores', () => {
    const edition = { sport: 'soccer', competition: 'championship', startYear: 2026 } as const;
    const row = {
      id: 'test-match-1', stage: 'regular', round: 1, home: 'Home', away: 'Away',
      homeScore: 0, awayScore: 0, date: '2026-08-08',
    } as const;
    expect(indexCompletedMatches(edition, [row]).get(row.id)).toMatchObject({
      date: row.date, homeScore: 0, awayScore: 0,
    });
    expect(() => indexCompletedMatches(edition, [row, { ...row, awayScore: 1 }])).toThrow(/duplicate/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, homeScore: null }])).toThrow(/score/i);
  });

  it('checks dated competition coordinates through the Soccer Career played match entry', () => {
    const edition = { league: 'Championship', year: 2026 } as const;
    const row = { id: 'playoff-1', round: 47, home: 'Home', away: 'Away', homeGoals: 0, awayGoals: 0, date: '2027-05-15' };
    expect(playedLeagueCompletedMatches(edition, [row], 'postseason').get(row.id)).toMatchObject({
      stage: 'postseason', round: 47, date: row.date, homeScore: 0, awayScore: 0,
    });
    expect(() => playedLeagueCompletedMatches(edition, [row])).toThrow(/fixture/);
    expect(() => playedLeagueCompletedMatches(edition, [{ ...row, round: 46 }], 'postseason')).toThrow(/fixture/);
    expect(() => playedLeagueCompletedMatches({ ...edition, year: 2028 }, [row], 'postseason')).toThrow(/fixture/);
    expect(() => playedLeagueCompletedMatches(edition, [{ ...row, date: '2027-02-29' }], 'postseason')).toThrow(/fixture/);
    expect(() => playedLeagueCompletedMatches(edition, [{ ...row, date: '' }], 'postseason')).toThrow(/fixture/);
    expect(() => playedLeagueCompletedMatches(edition, [{ ...row, away: row.home }], 'postseason')).toThrow(/fixture/);
    expect(playedLeagueCompletedMatches(edition, [{ ...row, round: 1, date: undefined }]).get(row.id)).not.toHaveProperty('date');
  });

  it('requires a world and a deciding score for a completed NBA fixture', () => {
    const edition = { sport: 'basketball', competition: 'nba', startYear: 2026, worldId: 'linked' } as const;
    const row = { id: 'r1-1', stage: 'regular', round: 1, home: 'OKC', away: 'BOS' } as const;
    expect(indexCompletedMatches(edition, [{ ...row, homeScore: null, awayScore: null }]).size).toBe(0);
    expect(indexCompletedMatches(edition, [{ ...row, homeScore: 97, awayScore: 96 }]).get(row.id)?.edition).toEqual(edition);
    expect(readSimulationCompetitionRules(edition)).toMatchObject({ version: 'nba-linked-2026-v1', regularRounds: 41 });
    expect(indexCompletedMatches(edition, [{ ...row, stage: 'postseason', round: 42, homeScore: 97, awayScore: 96 }]).size).toBe(1);
    expect(() => indexCompletedMatches(edition, [{ ...row, round: 42, homeScore: 97, awayScore: 96 }])).toThrow(/fixture/);
    expect(() => indexCompletedMatches(edition, [{ ...row, homeScore: 96, awayScore: 96 }])).toThrow(/score/i);
    expect(() => indexCompletedMatches({ ...edition, worldId: '' }, [])).toThrow(/competition edition/i);
    const wrongSport = { ...edition, sport: 'soccer' } as unknown as Parameters<typeof indexCompletedMatches>[0];
    expect(() => indexCompletedMatches(wrongSport, [])).toThrow(/competition edition/i);
    const unknownCompetition = { ...edition, competition: '__proto__', sport: undefined } as unknown as Parameters<typeof indexCompletedMatches>[0];
    expect(() => indexCompletedMatches(unknownCompetition, [])).toThrow(/competition edition/i);
  });


  it('keeps a decisive cup shootout tied on the scoreboard without accepting impossible winners', () => {
    const edition = { sport: 'soccer', competition: 'club-manager-copa-del-rey', startYear: 2026, worldId: 'a'.repeat(32) } as const;
    const row = {
      id: 'copa-r16', stage: 'postseason', round: 1, home: 'Real Madrid', away: 'Atlético Madrid',
      date: '2026-09-23', homeScore: 1, awayScore: 1, decision: { method: 'penalties', winner: 'Real Madrid' },
    } as const;
    expect(indexCompletedMatches(edition, [row]).get(row.id)).toMatchObject({
      edition, homeScore: 1, awayScore: 1, decision: row.decision, date: row.date,
    });
    expect(() => indexCompletedMatches(edition, [{ ...row, decision: undefined }])).toThrow(/score/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, awayScore: 0 }])).toThrow(/score/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, decision: { ...row.decision, winner: 'Barcelona' } }])).toThrow(/score/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, homeScore: null, awayScore: null }])).toThrow(/score/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, round: 2 }])).toThrow(/fixture/i);
    expect(() => indexCompletedMatches({ ...edition, startYear: 2027 }, [row])).toThrow(/edition/i);
    expect(() => indexCompletedMatches({ ...edition, competition: 'premier-league' }, [{ ...row, stage: 'regular' }])).toThrow(/score/i);
    expect(indexCompletedMatches(edition, [{ ...row, homeScore: 2, decision: undefined }]).get(row.id)?.homeScore).toBe(2);
  });

  it('uses the NFL career’s supported 17-game editions and accepts regular-season ties', () => {
    const edition = { sport: 'american-football', competition: 'nfl-my-career', startYear: 2021 } as const;
    const row = { id: 'game-17', stage: 'regular', round: 17, home: 'CIN', away: 'KC', homeScore: 24, awayScore: 24 } as const;
    expect(indexCompletedMatches(edition, [row]).get(row.id)).toMatchObject({ homeScore: 24, awayScore: 24 });
    expect(() => indexCompletedMatches({ ...edition, startYear: 2020 }, [row])).toThrow(/competition edition/i);
    expect(() => indexCompletedMatches({ ...edition, startYear: 2022 }, [row])).toThrow(/competition edition/i);
    expect(indexCompletedMatches({ ...edition, startYear: 2023 }, [row]).size).toBe(1);
    expect(() => indexCompletedMatches(edition, [{ ...row, round: 18 }])).toThrow(/fixture/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, stage: 'postseason' }])).toThrow(/fixture/i);
    expect(() => indexCompletedMatches(edition, [{ ...row, away: row.home }])).toThrow(/fixture/i);
  });

  it('indexes the compact college basketball competition by real completed stage with optional world identity', () => {
    const edition = { sport: 'basketball', competition: 'cbb-dynasty', startYear: 2026 } as const;
    const finalRegular = { id: 'regular-10-1', stage: 'regular', round: 10, home: 'DUKE', away: 'UNC', homeScore: 84, awayScore: 78 } as const;
    const conference = { ...finalRegular, id: 'postseason-11-1', stage: 'postseason', round: 11 } as const;
    const title = { ...conference, id: 'postseason-16-1', round: 16 } as const;
    expect(readSimulationCompetitionRules(edition)).toMatchObject({ version: 'cbb-dynasty-v1', regularRounds: 10 });
    expect([...indexCompletedMatches(edition, [finalRegular, conference, title]).values()]).toEqual(
      [finalRegular, conference, title].map(row => ({ ...row, edition, kind: 'MatchCompleted', version: 1 })),
    );
    const withWorld = { ...edition, worldId: 'a'.repeat(32) };
    expect(indexCompletedMatches(withWorld, [title]).get(title.id)?.edition).toEqual(withWorld);
    expect(() => indexCompletedMatches(edition, [{ ...title, round: 17 }])).toThrow(/fixture/i);
    expect(() => indexCompletedMatches(edition, [{ ...conference, stage: 'regular' }])).toThrow(/fixture/i);
    expect(() => indexCompletedMatches(edition, [{ ...title, homeScore: title.awayScore }])).toThrow(/score/i);
  });
});

describe('shared completed match outcomes without scores', () => {
  const baseball = { sport: 'baseball', competition: 'mlb-front-office', startYear: 2026 } as const;
  const hockey = { sport: 'ice-hockey', competition: 'nhl-front-office', startYear: 2026 } as const;
  const game = { id: 'recent-game', round: 20, home: 'NYR', away: 'BOS', winner: 'NYR' };

  it('returns the exact winner and independently recorded hockey overtime without synthesizing scores', () => {
    const worldId = 'f'.repeat(32);
    const hockeyGame = { ...game, overtime: true };
    expect(readCompletedMatchOutcomes({ ...hockey, worldId }, [hockeyGame])).toEqual([{
      ...hockeyGame, kind: 'MatchOutcome', version: 1, stage: 'regular', edition: { ...hockey, worldId },
    }]);
    const baseballGame = { id: 'game-27', round: 27, home: 'BOS', away: 'ATL', winner: 'ATL' };
    expect(readCompletedMatchOutcomes(baseball, [baseballGame])).toEqual([{
      ...baseballGame, kind: 'MatchOutcome', version: 1, stage: 'regular', edition: baseball,
    }]);
    expect(readCompletedMatchOutcomes({ ...hockey, worldId: 'other' }, [hockeyGame])).toBeUndefined();
  });

  it('withholds a duplicate, invalid winner, missing hockey overtime or baseball overtime', () => {
    const hockeyGame = { ...game, overtime: false };
    const baseballGame = { id: 'game-27', round: 27, home: 'BOS', away: 'ATL', winner: 'ATL' };
    expect(readCompletedMatchOutcomes(hockey, [hockeyGame, hockeyGame])).toBeUndefined();
    expect(readCompletedMatchOutcomes(hockey, [hockeyGame, { ...hockeyGame, id: 'other', winner: 'VGK' }])).toBeUndefined();
    expect(readCompletedMatchOutcomes(hockey, [game])).toBeUndefined();
    expect(readCompletedMatchOutcomes(hockey, [{ ...hockeyGame, round: 21 }])).toBeUndefined();
    expect(readCompletedMatchOutcomes(baseball, [{ ...baseballGame, overtime: false }])).toBeUndefined();
    expect(readCompletedMatchOutcomes(baseball, [{ ...baseballGame, away: 'BOS', winner: 'BOS' }])).toBeUndefined();
    expect(readCompletedMatchOutcomes(baseball, [{ ...baseballGame, round: 28 }])).toBeUndefined();
  });

  it('keeps scored results and modeled winner-only reports on their own competition paths', () => {
    const fakeScoredEdition = baseball as unknown as Parameters<typeof indexCompletedMatches>[0];
    expect(() => indexCompletedMatches(fakeScoredEdition, [{ ...game, stage: 'regular', homeScore: 1, awayScore: 0 }]))
      .toThrow(/competition edition/i);
    const wrongWinnerEdition = { sport: 'basketball', competition: 'nba', startYear: 2026, worldId: 'f'.repeat(32) };
    expect(readCompletedMatchOutcomes(wrongWinnerEdition as unknown as typeof baseball, [game])).toBeUndefined();
  });
});
