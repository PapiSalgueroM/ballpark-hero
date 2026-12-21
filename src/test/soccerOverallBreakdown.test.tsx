import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OverallBreakdown } from '@/components/soccer-career/OverallBreakdown';
import { allocOverall } from '@/lib/careerEras';
import { alignOpeningSkills } from '@/lib/soccerCareerOverall';
import { POSITION_OFFSETS, referenceLine } from '@/lib/soccerCareerAttributes';
import {
  applyTrainingResult, calcOverall, FALLBACK_CLUBS, initCareer, previewQueuedSkills,
} from '@/lib/soccerCareerEngine';

const skills = { pace: 75, shooting: 75, passing: 75, dribbling: 75, defending: 75, physical: 75, reflexes: 75 };
const create = (pos: string) => initCareer('Academy player', 'England', pos, '2020-24', skills, 75, 2020, FALLBACK_CLUBS);

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Opening abilities and training in Soccer Career', () => {
  it.each(Object.keys(POSITION_OFFSETS))('matches every rolled and boundary rating for %s', position => {
    for (let target = 25; target <= 99; target++) {
      const profile = referenceLine(position, target);
      const line = alignOpeningSkills(Object.freeze(profile), position, target);
      expect(Object.values(line).every(n => Number.isInteger(n) && n >= 25 && n <= 99)).toBe(true);
      expect(allocOverall(line, position)).toBe(target);
      expect(calcOverall(line, position)).toBe(target);
    }
  });

  it('keeps the historical keeper arithmetic even around half-point ties', () => {
    for (let reflexes = 20; reflexes < 100; reflexes++) {
      for (let passing = 20; passing < 100; passing++) {
        const line = { ...skills, reflexes, passing };
        const previous = Math.round(reflexes * 0.3 + line.defending * 0.2 + line.physical * 0.2 +
          line.pace * 0.1 + passing * 0.1 + line.dribbling * 0.05 + line.shooting * 0.05);
        expect(calcOverall(line, 'GK')).toBe(previous);
      }
    }
  });

  it('models the actual keeper reward without awarding points, generating draws or consuming a session', () => {
    const career = create('GK');
    const original = JSON.stringify(career);
    const random = vi.spyOn(Math, 'random');
    const train = vi.fn();
    render(<OverallBreakdown career={career} onTrain={train} />);
    expect(screen.getByText(/30%/)).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Reflexes 75 → 77');
    expect(screen.getByRole('status')).toHaveTextContent('OVR 75 → 76');
    for (const [name, value] of [['50 to 79', 50], ['0 to 49', 49], ['80+', 80]] as const) {
      fireEvent.click(screen.getByRole('button', { name }));
      const actual = previewQueuedSkills(applyTrainingResult(career, 'shooting', value));
      expect(screen.getByRole('status')).toHaveTextContent(`Reflexes 75 → ${actual.reflexes}`);
      expect(screen.getByRole('status')).toHaveTextContent(`OVR 75 → ${calcOverall(actual, 'GK')}`);
    }
    const button = screen.getByRole('button', { name: 'Choose a drill at training' });
    fireEvent.click(button);
    expect(train).toHaveBeenCalledWith(button);
    expect(JSON.stringify(career)).toBe(original);
    expect(random).not.toHaveBeenCalled();
  });

  it('includes pending rewards, caps at 99 and never offers a second bank in the same year', () => {
    const career = create('ST');
    career.shooting = 98;
    career.statBoostNextSeason = { shooting: 2, physical: -2 };
    career.overall = calcOverall(career, career.position);
    const view = render(<OverallBreakdown career={career} onTrain={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Shooting 99 → 99');
    expect(screen.getByRole('status')).toHaveTextContent('Already at the cap');
    expect(screen.getByText('(-2 queued)')).toBeVisible();
    const trained = applyTrainingResult(career, 'passing', 85);
    view.rerender(<OverallBreakdown career={trained} onTrain={vi.fn()} />);
    expect(screen.queryByLabelText('Skill to train')).toBeNull();
    expect(screen.getByText(/Session used/)).toBeVisible();
    expect(trained.statBoostNextSeason).toEqual({ shooting: 2, physical: -2, passing: 2 });
  });

  it('shows saved checkpoints and rehab, never inventing points from a season average', () => {
    const career = create('ST');
    const season = career.seasons.at(-1)!;
    season.ovr = 74;
    const view = render(<OverallBreakdown career={career} onTrain={vi.fn()} />);
    expect(screen.queryByRole('list')).toBeNull();
    season.ratingPath = [73, 74, 75, 75, 76];
    season.rehabOverall = [76, 75];
    view.rerender(<OverallBreakdown career={{ ...career }} onTrain={vi.fn()} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText(/season · \+3 OVR/)).toBeVisible();
    expect(screen.getByText(/rehabilitation · 76 to 75 OVR/)).toBeVisible();
  });
});
