import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MatchReportCard } from '@/components/club-manager/MatchReportCard';
import { MatchFormReview } from '@/components/club-manager/MatchFormReview';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import {
  SAVE_KEY, type PlayerRatingLine, clubDefFor, loadCareer, matchStrengthNow, playNextEntry, playerFormImpact, registerLeagueOverrides, saveCareer,
  sellValue, startCareer, startNextSeason, xiFitReport,
} from '@/lib/clubManager';
import { declineScale, retireChance } from '@/lib/clubManagerEras';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { saveFence } from '@/lib/saveFence';

const career = (club = 'Everton') => startCareer(club, 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

it('prices recent performances without compounding changes to permanent value, role or OVR', () => {
  const base = { ...career().squad[0], contractYears: 3, rating: 78, value: 50 };
  const hot = { ...base, recentGrades: [80, 82, 91, 90, 94] };
  const cold = { ...base, recentGrades: [54, 53, 51, 52, 54] };
  expect(playerFormImpact(hot)).toMatchObject({ matchOvr: 80, valuePercent: 30 });
  expect(playerFormImpact(cold)).toMatchObject({ matchOvr: 76, valuePercent: -25 });
  expect([sellValue(base), sellValue(hot), sellValue(cold), sellValue(hot)]).toEqual([45, 58.5, 33.8, 58.5]);
  expect(sellValue({ ...hot, contractYears: 1 })).toBe(26.3);
  expect(hot).toMatchObject({ value: 50, rating: 78, contractYears: 3 });
  for (const recentGrades of [[100, 100], [110, 110, 110], [NaN, 100, 90], [100, 100, 100, 100, 100, 100]]) {
    expect(playerFormImpact({ ...base, recentGrades })).toMatchObject({ matchOvr: 78, valuePercent: 0 });
  }
});

it('shows the same form boost in Squad, the XI preview and match calculations', () => {
  const state = career();
  const warm = { ...state, squad: state.squad.map(p => ({ ...p, recentGrades: [90, 90, 90, 90, 90] })) };
  expect(matchStrengthNow(warm) - matchStrengthNow(state)).toBeCloseTo(2, 8);
  expect(xiFitReport(warm).raw - xiFitReport(state).raw).toBeCloseTo(2, 8);
  const p = warm.squad[0];
  render(<SquadScreen squad={warm.squad} xiIds={warm.xiIds} career={warm} />);
  fireEvent.click(screen.getByText(p.name));
  expect(screen.getByText(`Match OVR ${p.rating + 2} · Base ${p.rating}`)).toBeVisible();
  expect(screen.getByText('Value from form +30%')).toBeVisible();
});

it('starts on the next match in a season-six save and stores only five rated appearances', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const state = career();
  state.season = 6;
  expect(state.squad.every(p => !p.recentGrades)).toBe(true);
  const played = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  expect(played.squad.some(p => p.recentGrades?.length === 1)).toBe(true);
  for (const p of played.squad) p.recentGrades = [45, 50, 60, 70, 80];
  const next = playNextEntry(played, { skipHalftime: true, noCoach: true }).state;
  const changed = next.squad.find(p => p.recentGrades?.[0] === 50)!;
  expect(changed.recentGrades).toEqual([50, 60, 70, 80, expect.any(Number)]);
  expect(saveCareer(next)).toBe(true);
  const loaded = loadCareer()!.squad.find(p => p.id === changed.id)!;
  expect(playerFormImpact(loaded)).toEqual(playerFormImpact(changed));
  expect(sellValue(loaded)).toBe(sellValue(changed));
});

it('lets elite veterans retain more ability while retirement and position still matter', () => {
  expect(declineScale('GK', 90)).toBeLessThan(declineScale('ST', 90));
  expect(declineScale('ST', 90)).toBeLessThan(declineScale('ST', 84));
  expect(declineScale('ST', 78)).toBe(declineScale('ST'));
  expect(retireChance(42, 92, 'GK')).toBe(1);
  // The same age and random draws over one league season.
  vi.spyOn(Math, 'random').mockReturnValue(0.92);
  const start = career();
  const regular = { ...start.squad[0], age: 39, rating: 75, position: 'ST' as const, potential: 95, contractYears: 4 };
  const summer = (rating: number) => startNextSeason({ ...start, inSeasonRatings: undefined,
    squad: [{ ...regular, rating }, ...start.squad.slice(1)] }).squad.find(p => p.id === regular.id)!;
  const star = summer(89);
  expect(star.age).toBe(40);
  expect(star.rating).toBeGreaterThan(80);
  expect(89 - star.rating).toBeLessThan(75 - summer(75).rating);
});

it('keeps veteran progression reproducible across saves and preserves the pre-seed curve', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.92);
  const start = startCareer('Everton');
  const veteran = { ...start.squad[0], position: 'ST' as const, age: 36, rating: 90, potential: 95, contractYears: 4 };
  const input = { ...start, worldSeed: 0, squad: [veteran, ...start.squad.slice(1)] };
  const advance = (state: typeof start) => startNextSeason(state).squad.find(p => p.id === veteran.id)!;
  expect(saveCareer(input)).toBe(true);
  const loaded = loadCareer()!;
  expect(loaded.worldSeed).toBe(0);
  expect(loaded.squad[0]).toMatchObject({ age: 36, rating: 90 });
  const saved = localStorage.getItem(SAVE_KEY);
  expect(advance(loaded)).toMatchObject({ age: 37, rating: 88 });
  expect(advance(input)).toMatchObject({ age: 37, rating: 88 });
  expect(localStorage.getItem(SAVE_KEY)).toBe(saved);
  for (const worldSeed of [undefined, -1]) {
    expect(advance({ ...input, worldSeed })).toMatchObject({ age: 37, rating: 89 });
  }
  for (const pos of ['GK', 'ST', 'CB'] as const) {
    expect(declineScale(pos, 78)).toBe(declineScale(pos, 78, 'legacy'));
    expect(declineScale(pos, 90)).toBeGreaterThanOrEqual(declineScale(pos, 90, 'legacy'));
  }
  expect(declineScale('GK', 90)).toBe(declineScale('GK', 90, 'legacy'));
});

it('funds promotion to the Premier League and sets the new league target from squad strength', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const start = career('Norwich City');
  start.budget = 0;
  start.table = start.table.map((row, i) => ({ ...row, pts: row.club === start.clubName ? 120 : 90 - i }));
  start.pendingSummary = { season: start.season, club: start.clubName, position: 1 } as NonNullable<typeof start.pendingSummary>;
  const quote = summerFinanceQuote(start, 1)!;
  expect(quote.division).toBe('Premier League');
  expect(quote.divisionSupport).toBeGreaterThan(0);
  expect(quote.allocation).toBeGreaterThan(clubDefFor(start.clubName).budget * 1.7);
  const promoted = startNextSeason(start);
  expect(promoted.summerBudget).toMatchObject({ divisionSupport: quote.divisionSupport, allocation: quote.allocation, opening: quote.opening });
  expect(promoted.boardObjectives?.find(o => o.id === 'league')?.target).toBe(17);
  const strong = career('Norwich City');
  strong.table = start.table;
  strong.pendingSummary = start.pendingSummary;
  strong.squad = strong.squad.map(p => ({ ...p, rating: 94, age: 25, contractYears: 4 }));
  const contender = startNextSeason(strong);
  expect(contender.summerBudget?.squadRank).toBe(1);
  expect(contender.boardObjectives?.find(o => o.id === 'league')?.target).toBe(1);
});

it('shows the saved grade that dropped out and prices after a match, including a league base review', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const state = career();
  for (const p of state.squad) p.recentGrades = [45, 73, 72, 71, 70];
  const prior = JSON.parse(JSON.stringify(state.squad)) as typeof state.squad;
  const { report, state: after } = playNextEntry(state, { skipHalftime: true, noCoach: true });
  const lines = report!.detail!.myRatings;
  expect(lines.length).toBeGreaterThanOrEqual(11);
  for (const line of lines) {
    const before = prior.find(p => p.name === line.name)!;
    const next = after.squad.find(p => p.id === before.id)!;
    expect(line.formReview).toEqual({
      before: { base: before.rating, matchOvr: playerFormImpact(before).matchOvr,
        valuePercent: playerFormImpact(before).valuePercent, sale: before.onLoan ? null : sellValue(before) },
      after: { base: next.rating, matchOvr: playerFormImpact(next).matchOvr,
        valuePercent: playerFormImpact(next).valuePercent, sale: next.onLoan ? null : sellValue(next) },
      grades: [73, 72, 71, 70, Math.round(line.rating * 10)], expired: 45,
    });
    expect(line.formReview!.grades).not.toBe(next.recentGrades);
    expect(line.formReview!.grades).toEqual(next.recentGrades);
  }
  expect(report!.detail!.oppRatings?.some(line => line.formReview)).toBeFalsy();
  const saved = JSON.stringify(report);
  render(<MatchReportCard report={JSON.parse(saved)} career={after} clubName={state.clubName} onContinue={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'All player ratings' }));
  expect(screen.getAllByLabelText(/^Form after this match/)).toHaveLength(lines.length);
  fireEvent.click(screen.getAllByLabelText(/^Form after this match/)[0]);
  expect(screen.getAllByText('The new rating replaces 4.5 in the last five.')[0]).toBeVisible();
  expect(saveCareer(after)).toBe(true);
  const resumed = loadCareer()!;
  const current = resumed.squad.find(p => p.name === lines[0].name)!;
  expect(playerFormImpact(current).matchOvr).toBe(lines[0].formReview!.after.matchOvr);
  playNextEntry(resumed, { skipHalftime: true, noCoach: true });
  expect(JSON.stringify(report)).toBe(saved);
});

it('keeps players on loan out of the sale estimate and distinguishes base improvement from form', () => {
  const player: PlayerRatingLine = {
    name: 'Taylor River', pos: 'CB', goals: 0, assists: 0, rating: 9.2,
    formReview: { before: { base: 77, matchOvr: 77, valuePercent: 0, sale: null },
      after: { base: 78, matchOvr: 80, valuePercent: 30, sale: null }, grades: [90, 90, 95, 92] },
  };
  const view = render(<MatchFormReview player={player} />);
  fireEvent.click(screen.getByLabelText(/Taylor River, match OVR 77 to 80/));
  expect(screen.getByText('77 → 78')).toBeVisible();
  expect(screen.getByText('0 → +2')).toBeVisible();
  expect(screen.queryByText('Sale estimate')).toBeNull();
  expect(screen.queryByText(/Value from form/)).toBeNull();
  view.rerender(<MatchFormReview player={{ ...player, formReview: undefined }} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<MatchFormReview player={{ ...player, rating: 5.5 }} />);
  expect(view.container).toBeEmptyDOMElement();
});

it('records a form sample only with a rated appearance and shows the remaining games', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const state = career();
  const { report, state: after } = playNextEntry(state, { skipHalftime: true, noCoach: true });
  const rows = report!.detail!.myRatings;
  expect(after.squad.filter(p => p.recentGrades)).toHaveLength(rows.length);
  expect(rows.every(p => p.formReview?.grades.length === 1 && p.formReview.after.valuePercent === 0)).toBe(true);
  render(<MatchFormReview player={rows[0]} />);
  fireEvent.click(screen.getByLabelText(/^Form after this match/));
  expect(screen.getByText('2 more rated appearances until form affects OVR.')).toBeVisible();
});

it('sorts last-five ratings separately from season averages on both layouts and keeps missing grades last', () => {
  const state = career();
  const squad = [
    { ...state.squad[0], apps: 8, ratingSum: 64, recentGrades: [61, 62, 63] },
    { ...state.squad[1], apps: 9, ratingSum: 54, recentGrades: [70, 75, 80, 85, 90] },
    { ...state.squad[2], apps: 0, ratingSum: 0, recentGrades: [200] },
  ];
  const raw = JSON.stringify(squad);
  const view = render(<SquadScreen squad={squad} xiIds={state.xiIds} career={state} />);
  const rows = () => [...view.container.querySelectorAll('[data-cm-squad-row]')];
  const order = () => rows().map(el => el.getAttribute('data-cm-squad-row'));
  const [first, second, third] = squad.map(p => p.id);
  fireEvent.click(screen.getByRole('button', { name: 'Last five' }));
  expect(order()).toEqual([second, first, third]);
  for (const cell of ['phone', 'form']) {
    expect(rows()[0].querySelector(`[data-cm-cell="${cell}"]`)).toHaveTextContent('8.0 5 games');
    expect(rows()[1].querySelector(`[data-cm-cell="${cell}"]`)).toHaveTextContent('6.2 3 games');
    expect(rows()[2].querySelector(`[data-cm-cell="${cell}"]`)).toHaveTextContent('-');
  }
  fireEvent.click(screen.getByRole('button', { name: 'Sort by form' }));
  expect(order()).toEqual([first, second, third]);
  fireEvent.click(screen.getByRole('button', { name: 'Season average' }));
  expect(order()).toEqual([first, second, third]);
  expect(rows()[0].querySelector('[data-cm-cell="form"]')).toHaveTextContent(/^8.0$/);
  expect(JSON.stringify(squad)).toBe(raw);
});
