import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceProSeason, FALLBACK_CLUBS as clubs, initCareer, openingKickCompetition, readPendingPlayedLeague,
  readPendingShieldKick, resolvePendingShieldKick, type CareerState, type SeasonRecord,
} from '@/lib/soccerCareerEngine';
import { historicalBundesligaMembers } from '@/lib/soccerCareerHistoricalBundesliga';
import { currentGermanQualification, historicalSupercup } from '@/lib/soccerCareerHistoricalSupercup';
import { openPlayedLeague, playedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { drawPokal } from '@/lib/soccerCareerPokal';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import {
  careerOpeningAnnualStats, countGermanSupercups, germanQualification, germanSupercupSeasonStats, historicalOpeningStrengths,
  playGermanSupercup, readGermanSupercup, supercupSlot,
} from '@/lib/soccerCareerExtraCups';
import { clubWorldCup2025Campaign, clubWorldCupSeasonStats } from '@/lib/soccerClubWorldCup';
import { HistoricalSupercupResult, ShieldKickOffer } from '@/components/soccer-career/ShieldKickCard';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { vi.restoreAllMocks(); });

function seed() {
  let value = 98;
  vi.spyOn(Date, 'now').mockReturnValue(1650000000000);
  vi.spyOn(Math, 'random').mockImplementation(() =>
    ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296));
}

// Controlled full season. Bayern win both games against everyone, Dortmund
// win both fixtures against everyone else. The cup uses its own real draw.
function qualifyingRow(year: number, seed = 712, won = true): SeasonRecord {
  const club = 'Bayern Munich';
  const field = historicalBundesligaMembers(year, club)!;
  const order = [club, 'Dortmund', ...field.filter(c => c !== club && c !== 'Dortmund')];
  const league = openPlayedLeague({ league: 'Bundesliga', club, year, seed,
    members: field.map(name => ({ club: name, strength: 62 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(34).fill(null) } })!;
  league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => order.indexOf(home) < order.indexOf(away) ? [1, 0] : [0, 1]);
    const own = matches.findIndex(match => match.home === club || match.away === club);
    return { scores, appearance: null, goals: [{ minute: 65, side: scores[own][0] ? 'home' : 'away' }] };
  });
  const row: SeasonRecord = { ...cupSeason, year, club, clubCountry: 'Germany', type: 'playing', leagueSize: 18, leagueFinish: 1, leagueTitle: true,
    domesticCup: won, playedLeague: league, cupRun: drawPokal(league, won)! };
  return row;
}

function starter(row: SeasonRecord): CareerState {
  const stats = { pace: 92, shooting: 92, passing: 92, defending: 92, physical: 92, reflexes: 92, dribbling: 92 };
  const club = clubs.find(c => c.name === 'Bayern Munich')!;
  const initial = initCareer('Ari Sommer', 'Germany', 'ST', '2015-19', stats, 92, 2015, clubs, null, 95);
  const signed = acceptOffer(initial, { club, contractYears: 5, wage: 300000, transferFee: 0 });
  return { ...signed, phase: 'playing', age: 23, rival: null, competitiveAwards: true,
   historicalBundesliga: 1, seasons: [row], germanSupercupQualification: historicalSupercup(row) ?? undefined };
}

const reload = (c: CareerState) => parseSoccerCareerSave(serializeSoccerCareerSave(c, 1)) as CareerState;

it('resumes only with the 2010 edition and never uses the cup runner-up after a double', () => {
  expect(historicalSupercup(qualifyingRow(2008))).toBeNull();
  const first = historicalSupercup(qualifyingRow(2009))!;
  expect(first).toMatchObject({ eventYear: 2010, leagueWinner: 'Bayern Munich', cupWinner: 'Bayern Munich',
    runnerUp: 'Dortmund', historical: { challengerPlace: 2 }, proof: { cup: { kind: 'played-dfb-pokal', year: 2009 } } });
  expect(first.entrants[1]).toEqual({ club: 'Dortmund', via: 'league-runner-up' });
  expect(historicalSupercup(qualifyingRow(2025))?.eventYear).toBe(2026);
  expect(historicalSupercup(qualifyingRow(2023, 712, false))?.entrants[1]).toEqual({
    club: 'Leverkusen', via: 'dfb-pokal-winner',
  });
  expect(supercupSlot(2009)).toBeNull();
  expect(supercupSlot(2020)).toContain('30 September 2020');
  expect(supercupSlot(2026)).toContain('22 August 2026');
  expect(supercupSlot(2027)).toBeNull();
  expect(historicalOpeningStrengths(0)).toEqual([4.5, 1]);
});

it('requires an intact played season, all 63 cup scores, both proofs and a matching year', () => {
  seed();
  const row = qualifyingRow(2019);
  const c = starter(row);
  const q = historicalSupercup(row)!;
  expect(currentGermanQualification(reload(c))).toEqual(q);
  expect(germanQualification({ ...q, historical: undefined })).toBeNull();
  expect(germanQualification({ ...q, historical: { ...q.historical, challengerPlace: 1 } })).toBeNull();
  expect(germanQualification({ ...q, proof: { ...q.proof, league: { kind: 'league-world-close', year: 2019 } } })).toBeNull();
  expect(germanQualification({ ...q, proof: { ...q.proof, cup: { kind: 'phone-world', year: 2019 } } })).toBeNull();
  expect(germanQualification(q, 2021)).toBeNull();
  expect(historicalSupercup({ ...row, leagueFinish: 2 })).toBeNull();
  expect(historicalSupercup({ ...row, playedLeague: undefined })).toBeNull();
  expect(historicalSupercup({ ...row, cupRun: undefined })).toBeNull();
  expect(openingKickCompetition({ ...c, germanSupercupQualification: { ...q, seed: 812 } })).toBeNull();
  expect(openingKickCompetition({ ...c, historicalBundesliga: undefined })).toBeNull();
  expect(openingKickCompetition({ ...c, germanSupercupQualification: undefined })).toBeNull();
  expect(openingKickCompetition({ ...c, currentClub: 'Freiburg' })).toBeNull();
  expect(openingKickCompetition({ ...c, currentClub: 'Dortmund' })).toBe('german-supercup');
  expect(openingKickCompetition({ ...c, pendingSuspensionMatches: 1 })).toBeNull();
  const missing = reload(c);
  missing.seasons.at(-1)!.cupRun!.pokalScores!.pop();
  expect(currentGermanQualification(missing)).toBeUndefined();
  expect(openingKickCompetition(missing)).toBeNull();
});

it('holds the fifth kick across a save and carries the score into the first playable league match once', () => {
  seed();
  const c = starter(qualifyingRow(2019));
  const start = vi.fn();
  const panel = render(<ShieldKickOffer german historical={historicalSupercup(c.seasons.at(-1))!} league="Bundesliga" onStart={start} />);
  expect(screen.getByText(/Runners-up Dortmund/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Play Supercup and league' }));
  expect(start).toHaveBeenCalledTimes(1);
  const held = reload(advanceProSeason(c, clubs, true, true, false, true));
  const kick = readPendingShieldKick(held)!;
  expect(kick).toMatchObject({ eventYear: 2020, opponent: 'Dortmund', score: [1, 1], penaltiesBefore: [2, 3] });
  expect(held.pendingShieldKick?.playLeague).toBe(true);
  expect(resolvePendingShieldKick(held, clubs, 'wrong', 'centre')).toBe(held);
  const wrongStrength = reload(held);
  wrongStrength.pendingShieldKick!.teamStrengths[0] += 0.001;
  expect(readPendingShieldKick(wrongStrength)).toBeNull();
  const next = reload(resolvePendingShieldKick(held, clubs, kick.id, 'centre'));
  expect(resolvePendingShieldKick(next, clubs, kick.id, 'centre')).toBe(next);
  expect(next.age).toBe(held.age);
  expect(readPendingPlayedLeague(next)).toMatchObject({ league: 'Bundesliga', roundsPlayed: 0 });
  const match = next.pendingPlayedLeague!.season.germanSupercup!;
  panel.rerender(<HistoricalSupercupResult match={match} />);
  const result = screen.getByRole('region', { name: 'German Supercup result' });
  expect(result).toHaveTextContent('You aimed centre and scored');
  expect(result).toHaveTextContent('Dortmund won 7-6 on penalties.');
  expect(result).toHaveTextContent('Shootout kicks don’t count as goals.');
  expect(countGermanSupercups(next.seasons)).toBe(0);
});

it('removes the 2025 Club World Cup before checking the 2024 Supercup and restoring the league ledger', () => {
  const q = historicalSupercup(qualifyingRow(2023))!;
  const club = q.leagueWinner;
  const annual = { apps: 25, goals: 7, assists: 3, cleanSheets: 0, rating: 5.1 };
  const opener = playGermanSupercup({ eventYear: 2024, qualification: q, playerName: 'Ari Sommer',
    club, clubCountry: 'Germany', position: 'ST', overall: 95, selectionChance: 1, unavailableReason: null,
    teamStrengths: historicalOpeningStrengths(2), englishOpening: null })!;
  const first = germanSupercupSeasonStats(annual, opener);
  expect(first.rating).not.toEqual(annual.rating);
  const summer = clubWorldCup2025Campaign(club, 'summer', () => 2,
    { overall: 95, lastRating: first.rating, lastGoals: first.goals, position: 'ST', age: 24, isCaptain: false }, 1)!;
  const both: SeasonRecord = { ...cupSeason, year: 2024, club, clubCountry: 'Germany',
    ...clubWorldCupSeasonStats(first, summer), clubWorldCup: { ...summer, annualRating: first.rating },
    germanSupercup: { ...opener, annualRating: annual.rating } };
  const restored = JSON.parse(JSON.stringify(both)) as SeasonRecord;
  expect(readGermanSupercup(restored)).toEqual(both.germanSupercup);
  expect(careerOpeningAnnualStats(restored)).toEqual(annual);
  expect(restored.apps).toBe(26 + summer.apps);
  const damaged = structuredClone(restored);
  damaged.clubWorldCup!.annualRating = 8.4;
  expect(readGermanSupercup(damaged)).toBeNull();
  expect(careerOpeningAnnualStats(damaged)).toBeNull();
  restored.germanSupercup!.score[0]++;
  expect(readGermanSupercup(restored)).toBeNull();
  expect(careerOpeningAnnualStats(restored)).toBeNull();
});
