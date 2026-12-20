import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BallonVoteReview } from '@/components/soccer-career/BallonVoteReview';
import { calcBdorPoints, honourPoints } from '@/lib/soccerBallonVote';
import { recordedClubGoals } from '@/lib/soccerCareerClubGoals';
import {
  acceptOffer, advanceProSeason, FALLBACK_CLUBS, initCareer, repairCareer, type BallonDorResult, type CareerState,
} from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Ballon d’Or performance ballot', () => {
  it('keeps counting goals beyond 40 and assists beyond 27, including a decisive final assist', () => {
    expect(calcBdorPoints(40, 27, [])).toBe(53.5);
    expect(calcBdorPoints(47, 28, [])).toBe(61);
    expect(calcBdorPoints(47, 29, [])).toBe(61.5);
  });

  it('scores each honour once and counts the stronger of position and attacking performance', () => {
    expect(honourPoints(['Continental', 'Continental'])).toBe(11);
    expect(honourPoints(['Nations League', 'Club World Cup', 'Shield', 'Supercup'])).toBe(12);
    expect(calcBdorPoints(2, 8, ['UCL', 'League'], 45)).toBe(72);
    expect(calcBdorPoints(41, 12, ['Cup'], 45)).toBe(50);
  });

  it.each(['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LB', 'RB', 'CB', 'GK'])(
    'uses the same formula for every %s ballot in both modes, with the recap figures after reload', position => {
      vi.spyOn(Math, 'random').mockReturnValue(0.65);
      const skills = { pace: 92, shooting: 92, passing: 92, dribbling: 92, defending: 92, physical: 92, reflexes: 92 };
      const initial = initCareer('Ballot test', 'Brazil', position, '2020s', skills, 92, 2023, FALLBACK_CLUBS, null, 95);
      const club = FALLBACK_CLUBS.find(c => c.name === 'Real Madrid')!;
      const signed = acceptOffer(initial, { club, contractYears: 5, wage: 300000, transferFee: 0 });
      for (const competitive of [false, true]) {
        const career = advanceProSeason({ ...signed, age: 26, phase: 'playing', rival: null,
          competitiveAwards: competitive ? true : undefined }, FALLBACK_CLUBS);
        const saved = repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(career)) as CareerState);
        const season = saved.seasons.at(-1)!;
        const ballot = saved.pendingBallonDor!;
        expect(ballot).toEqual(career.pendingBallonDor);
        expect(ballot.vote).toMatchObject({
          competitive, eligible: true, goals: recordedClubGoals(saved, season), assists: season.assists,
        });
        const own = ballot.vote!;
        expect(ballot.playerPoints).toBe(calcBdorPoints(own.goals, own.assists, own.trophies, own.rolePoints));
        expect(ballot.nominees).toHaveLength(10);
        const place = ballot.nominees.findIndex(row => row.isPlayer) + 1;
        if (place) expect(ballot.playerRank).toBe(place);
        const scores = ballot.nominees.map(row => row.points);
        expect(scores).toEqual([...scores].sort((a, b) => b - a));
        const rivals = ballot.nominees.filter(row => !row.isPlayer);
        if (ballot.playerPoints > Math.max(...rivals.map(row => row.points))) {
          expect(ballot.playerRank).toBe(1);
        }
        for (const row of ballot.nominees) {
          const raw = calcBdorPoints(row.goals, row.assists!, row.trophies, row.rolePoints);
          if (row.protection) {
            expect(competitive).toBe(false);
            expect(row.isPlayer).toBe(true);
            expect(row.points).toBeGreaterThan(raw);
          } else {
            expect(row.points).toBe(raw);
          }
        }
      }
    },
  );
});

const night: BallonDorResult = {
  year: 2026, playerPoints: 39, playerNominated: false, playerRank: 11,
  vote: { competitive: true, eligible: true, goals: 25, assists: 10, rolePoints: 0, trophies: ['League'] },
  nominees: [
    { name: 'First', nationality: 'Spain', club: 'Harbour', position: 'CAM', points: 60, goals: 3, assists: 22,
      rolePoints: 42, trophies: ['UCL'], isPlayer: false },
    { name: 'Second', nationality: 'Brazil', club: 'Town', position: 'ST', points: 40, goals: 32, assists: 10,
      rolePoints: 0, trophies: ['Cup'], isPlayer: false },
  ],
};

it('shows the missed cutoff and compares any rival without changing a saved ballot', () => {
  const before = JSON.stringify(night);
  const view = render(<BallonVoteReview night={night} />);
  expect(screen.getByText('1 behind the shortlist')).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Compare scores/));
  const table = screen.getByRole('table');
  expect(within(table).getAllByText('42')).toHaveLength(2);
  expect(screen.getByText(/UCL \+18/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  expect(within(table).getByText('40')).toBeInTheDocument();
  expect(screen.getByText(/Cup \+3/)).toBeInTheDocument();
  expect(JSON.stringify(night)).toBe(before);
  view.rerender(<BallonVoteReview night={{ ...night, vote: undefined }} />);
  expect(view.container).toBeEmptyDOMElement();
});
