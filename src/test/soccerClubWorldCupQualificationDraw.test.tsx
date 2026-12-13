import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClubWorldCupCard } from '@/components/club-manager/ClubWorldCupCard';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import {
  clubWorldCup2025Campaign, clubWorldCup2025TeamCampaign, clubWorldCupQualificationDrawNote, readClubWorldCup, simulateClubWorldCup2025,
} from '@/lib/soccerClubWorldCup';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

const tier = (name: string) => 1 + ([...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5);
const fixtureSeed = (index: number) => `metadata-2025-${index}`;
const draw = ['Inter Milan', 'Monterrey'];
const note = 'Inter Milan advanced from a simulated draw for group qualification. Team conduct points unavailable.';

describe('2025 Club World Cup qualification draw receipt', () => {
  it('records the existing draw across second and third place with every sporting result intact', () => {
    const tournament = simulateClubWorldCup2025(fixtureSeed(43), tier);
    expect(tournament.tables.E.map(({ club, points, gf, ga }) => [club, points, gf, ga])).toEqual([
      ['Urawa Red Diamonds', 6, 7, 4], ['Inter Milan', 4, 5, 4], ['Monterrey', 4, 5, 4], ['River Plate', 3, 3, 8],
    ]);
    expect(tournament.matches.filter(match => match.group === 'E').map(({ home, away, homeGoals, awayGoals }) =>
      [home, away, homeGoals, awayGoals])).toEqual([
      ['River Plate', 'Urawa Red Diamonds', 0, 4],
      ['Monterrey', 'Inter Milan', 1, 1],
      ['Inter Milan', 'Urawa Red Diamonds', 3, 1],
      ['River Plate', 'Monterrey', 1, 3],
      ['Inter Milan', 'River Plate', 1, 2],
      ['Urawa Red Diamonds', 'Monterrey', 2, 1],
    ]);
    expect(tournament.qualificationDraws.E).toEqual(draw);
    expect(tournament.matches.find(match => match.schedule.matchNumber === 56)?.away).toBe('Inter Milan');
  });

  it('records only the tied clubs that remain level across the cut after overall goal difference', () => {
    const cutoff = simulateClubWorldCup2025(fixtureSeed(3), tier);
    expect(cutoff.tables.G.map(({ club, points, gf, ga }) => [club, points, gf, ga])).toEqual([
      ['Man City', 9, 4, 0], ['Juventus', 2, 2, 3], ['Wydad Casablanca', 2, 2, 3], ['Al Ain', 2, 2, 4],
    ]);
    expect(cutoff.qualificationDraws.G).toEqual(['Juventus', 'Wydad Casablanca']);

    const alreadyThrough = simulateClubWorldCup2025(fixtureSeed(29), tier);
    expect(alreadyThrough.tables.G.slice(0, 2).map(({ club, points, gf, ga }) => [club, points, gf, ga])).toEqual([
      ['Man City', 7, 3, 0], ['Al Ain', 7, 3, 0],
    ]);
    expect(alreadyThrough.qualificationDraws.G).toBeUndefined();
    const alreadyOut = simulateClubWorldCup2025(fixtureSeed(2), tier);
    expect(alreadyOut.tables.D.slice(2).map(({ club, points, gf, ga }) => [club, points, gf, ga])).toEqual([
      ['Esperance', 1, 2, 5], ['Chelsea', 1, 2, 5],
    ]);
    expect(alreadyOut.qualificationDraws.D).toBeUndefined();
  });

  it('shows the saved draw in both group results and holds earlier campaign data without a receipt', () => {
    const manager = clubWorldCup2025TeamCampaign('Inter Milan', fixtureSeed(43), tier)!;
    const player = clubWorldCup2025Campaign('Monterrey', fixtureSeed(43), tier, null, 0)!;
    expect(manager.qualificationDraw).toEqual(draw);
    expect(player.qualificationDraw).toEqual(draw);
    expect(player.matches.at(-1)?.stage).toBe('Group');

    const managerView = render(<ClubWorldCupCard cup={manager} />);
    expect(managerView.container.querySelector('[data-cwc-qualification-draw]')).toHaveTextContent(note);
    const row: SeasonRecord = { ...cupSeason, year: 2024, club: 'Monterrey', clubWorldCup: player };
    const career = { lastUCLResult: null } as CareerState;
    const playerPanel = (season: SeasonRecord) => <SeasonCompetitionPanel career={career} row={season}
      competition={savedSeasonCompetitions(career, season).find(cup => cup.id === 'club-world-cup')!}
      navigation={null} exitLabel="Back" onClose={() => {}} />;
    const playerView = render(playerPanel(row));
    expect(playerView.container.querySelector('[data-cwc-qualification-draw]')).toHaveTextContent(note);

    const { qualificationDraw: managerDraw, ...olderManager } = manager;
    const { qualificationDraw: playerDraw, ...olderPlayer } = player;
    expect(managerDraw).toEqual(draw);
    expect(playerDraw).toEqual(draw);
    const old = { ...row, clubWorldCup: olderPlayer };
    const before = JSON.stringify(old);
    expect(readClubWorldCup(JSON.parse(before))).toEqual(olderPlayer);
    managerView.rerender(<ClubWorldCupCard cup={olderManager} />);
    playerView.rerender(playerPanel(old));
    expect(managerView.container.querySelector('[data-cwc-qualification-draw]')).toBeNull();
    expect(playerView.container.querySelector('[data-cwc-qualification-draw]')).toBeNull();
    expect(JSON.stringify(old)).toBe(before);
    expect(clubWorldCupQualificationDrawNote({ ...manager, qualificationDraw: [...draw].reverse() })).toBeUndefined();
  });

  it('only shows a draw when the decisive saved head-to-head scores leave one', () => {
    const seed = 'conduct-reader-audit-28';
    const drawn = ['LAFC', 'Esperance'];
    const owned = clubWorldCup2025TeamCampaign('LAFC', seed, tier)!;
    const observed = clubWorldCup2025Campaign('Chelsea', seed, tier, null, 0)!;
    expect(owned.table.slice(1, 3).map(team => [team.club, team.points, team.gf, team.ga])).toEqual([
      ['LAFC', 4, 3, 3], ['Esperance', 4, 3, 3],
    ]);
    expect(owned.matches.find(match => match.home === 'LAFC' && match.away === 'Esperance')).toMatchObject({
      homeGoals: 2, awayGoals: 0, schedule: { matchNumber: 23 },
    });
    expect(owned.qualificationDraw).toBeUndefined();
    expect(observed.qualificationDraw).toBeUndefined();
    const managerCopy = JSON.parse(JSON.stringify({ ...owned, qualificationDraw: drawn }));
    const playerCopy = JSON.parse(JSON.stringify({ ...observed, qualificationDraw: drawn }));
    const copies = [managerCopy, playerCopy];
    for (const copy of copies) {
      const before = JSON.stringify(copy);
      expect(clubWorldCupQualificationDrawNote(copy)).toBeUndefined();
      expect(JSON.stringify(copy)).toBe(before);
    }
    delete managerCopy.otherGroupMatches;
    delete playerCopy.otherGroupMatches;
    expect(clubWorldCupQualificationDrawNote(managerCopy)).toBeUndefined();
    expect(clubWorldCupQualificationDrawNote(playerCopy)).toContain('LAFC advanced from a simulated draw');
    expect(clubWorldCupQualificationDrawNote(clubWorldCup2025TeamCampaign('Monterrey', fixtureSeed(43), tier)!)).toBe(note);
  });
});
