import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import Panel from '@/components/club-manager/ClubManagerBoardPanel';
import Review from '@/components/club-manager/ClubManagerSeasonSummary';
import { careerLeagueOf, clubDefFor, finishSeason, italianSurvivalTarget, loadCareer, objectiveStatuses,
  registerLeagueOverrides, startCareer, startNextSeason, trimCareer, type CareerState } from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { seasonGrade } from '@/lib/clubManagerBoardVerdict';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;

// A double round robin where the higher side wins each meeting. The
// summer strength rank is intentionally below the survival objective.
// Only enable the review rule here. This schedule does not play transfers
// or loan returns. The rehire check plays those dates on a full save.
function finished(position: number) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('opening|Brescia'));
  const c = startCareer('Brescia', 'era2010', undefined, undefined, undefined, undefined, { survivalReview: 1 });
  const clubs = c.leagueClubs.filter(n => n !== c.clubName);
  clubs.splice(position - 1, 0, c.clubName);
  const results: Record<string, [number, number]> = {};
  const table = clubs.map((club, i) => {
    clubs.forEach((other, j) => {
      if (i !== j) results[club + '|' + other] = i < j ? [1, 0] : [0, 1];
    });
    const w = 2 * (19 - i), l = 2 * i;
    return { club, w, d: 0, l, gf: w, ga: l, pts: 3 * w };
  });
  expect(completeLeagueFinish({ clubs, results, table }, 20)).toBe(true);
  const summerBudget = { club: c.clubName, unspent: 0, allocation: c.budget, carried: 0,
    adjustments: 0, opening: c.budget, squadRank: 19 };
  return { ...c, summerBudget, table, week: c.calendar.length, pairResults: { [careerLeagueOf(c).id]: results } };
}

it.each([17, 18, 19, 20])('judges finish %i against the announced survival line without inventing a transfer', position => {
  const c = finished(position);
  expect(italianSurvivalTarget(c)).toBe(17);
  const run = (state: CareerState) => {
    vi.mocked(Math.random).mockImplementation(keyedRng('review draw'));
    const { summary } = finishSeason(state);
    return { summary, draw: Math.random() };
  };
  const old = run({ ...c, survivalReview: undefined });
  const current = run(c);
  expect(current.draw).toBe(old.draw);
  expect(current.summary.fate).toBeUndefined();
  expect(current.summary.position).toBe(position);
  expect(current.summary.objectives).toEqual(old.summary.objectives);
  expect(current.summary.objectives[0].hit).toBe(position === 17);
  if (position === 17) expect(current).toEqual(old);
  else {
    expect(current.summary.verdictGrade).toBe('C');
    expect(current.summary.verdict).toContain('#' + position);
    expect(current.summary.verdict).toContain('17');
    if (position === 19) expect(old.summary.verdictGrade).toBe('B');
  }
});

it('honours the trophy exception and never improves a harsher grade', () => {
  const inputs = { position: 19, expectation: 19, trophies: 1, europeWon: false, fate: null, missedSurvival: true };
  expect(seasonGrade(inputs).grade).toBe('B');
  expect(seasonGrade({ ...inputs, trophies: 0, expectation: 10 }).grade).toBe('F');
});

it('shows the target up front and keeps a saved B intact without praising a missed goal', () => {
  const c = finished(19);
  const ui = render(<Panel club={clubDefFor(c.clubName, c)} career={c} objStatuses={objectiveStatuses(c)} />);
  expect(screen.getByText(/Finish in the top 17/)).toBeTruthy();
  const old = finishSeason({ ...c, survivalReview: undefined });
  const saved = reload(old.state);
  const before = JSON.stringify(saved);
  ui.rerender(<Review sm={saved.pendingSummary!} c={saved} g={{ nextSeason: vi.fn(), startNew: vi.fn() }} />);
  expect(screen.getByText('Board verdict: B')).toBeTruthy();
  expect(screen.getByText(/Brescia will stay in Serie A/)).toBeTruthy();
  expect(screen.queryByText(old.summary.verdict)).toBeNull();
  expect(JSON.stringify(saved)).toBe(before);
  const current = reload(finishSeason(c).state);
  expect(current.pendingSummary?.verdictGrade).toBe('C');
  const next = startNextSeason(current);
  expect(next.season).toBe(current.season + 1);
  expect(next.boardConfidence).toBeLessThan(startNextSeason(saved).boardConfidence);
  expect(careerLeagueOf(next).id).toBe('seriea2010');
});

it('keeps top-half demands and the linked modern Italian pyramid out of this rule', () => {
  const c = finished(19);
  expect(italianSurvivalTarget({ ...c, boardObjectives: [{ ...c.boardObjectives[0], target: 10 }] })).toBeUndefined();
  expect(italianSurvivalTarget(startCareer('Lecce'))).toBeUndefined();
});
