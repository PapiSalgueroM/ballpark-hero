import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PlayerCardScreen } from '@/components/club-manager/PlayerCardScreen';
import { MatchReportCard } from '@/components/club-manager/MatchReportCard';
import { loadCareer, playNextEntry, registerLeagueOverrides, startCareer } from '@/lib/clubManager';
import { playerCardOf } from '@/lib/clubManagerCards';
import { keyedRng } from '@/lib/keyedRng';

function villa() {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('villa-card'));
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  return startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); registerLeagueOverrides(null); });

it('keeps the first grade on the Villa match sheet, in both averages and on the saved player card', () => {
  const { state, report } = playNextEntry(villa(), { skipHalftime: true, noCoach: true });
  const loaded = loadCareer(JSON.stringify(state))!;
  const lines = report!.detail!.myRatings;
  const view = render(<MatchReportCard career={loaded} report={report!} clubName={loaded.clubName} onContinue={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'All player ratings' }));
  expect(screen.getByText(/Match ratings are out of 10/)).toBeVisible();
  const rows = view.container.querySelectorAll('[data-cm-match-grade="mine"]');
  expect(rows.length).toBeGreaterThanOrEqual(11);
  expect(rows).toHaveLength(lines.length);
  for (const [i, row] of lines.entries()) {
    const p = loaded.squad.find(x => x.name === row.name)!;
    const ref = { k: 'mine', id: p.id } as const;
    const card = playerCardOf(loaded, ref)!;
    expect(rows[i]).toHaveTextContent(row.name);
    expect(rows[i]).toHaveTextContent(row.rating.toFixed(1) + ' out of 10');
    expect(card.now?.average).toBe(row.rating);
    expect(card.league?.average).toBe(row.rating);
    expect(card.rating).toBe(p.rating);
    expect(p.recentGrades).toEqual([Math.round(row.rating * 10)]);
  }
  const top = loaded.squad.find(x => x.name === lines[0].name)!;
  view.rerender(<PlayerCardScreen career={loaded} card={{ k: 'mine', id: top.id }} onBack={() => {}} />);
  expect(screen.getByText(/Latest game rating/)).toHaveTextContent(lines[0].rating.toFixed(1) + '/10');
  expect(screen.getByText(/Latest game rating/)).toHaveTextContent('Form kicks in after three rated games.');
  for (const label of ['This season', 'League']) {
    const panel = view.container.querySelector('[data-cm-card-line="' + label + '"]');
    expect(panel).toHaveTextContent('Averaging ' + lines[0].rating.toFixed(1) + '/10, 1 yellow');
  }
});

it('keeps permanent skill separate from temporary match OVR and the recent and season grades', () => {
  const state = villa();
  const p = state.squad[0];
  Object.assign(p, { rating: 79, apps: 4, ratingSum: 35.4, recentGrades: [88, 90, 94, 82] });
  const before = JSON.stringify(state);
  render(<PlayerCardScreen career={state} card={{ k: 'mine', id: p.id }} onBack={() => {}} />);
  expect(screen.getByText(/Base OVR 79/)).toHaveTextContent('Match OVR 81');
  expect(screen.getByText(/Latest game rating/)).toHaveTextContent('8.2/10. Form uses the last 4 rated games.');
  expect(screen.getByText('Averaging ' + (35.4 / 4).toFixed(1) + '/10')).toBeVisible();
  expect(JSON.stringify(state)).toBe(before);
});

it('never invents a latest match for an unused player, an old slot without grades or a parent club record', () => {
  const state = villa();
  const player = state.squad[0];
  const card = { k: 'mine' as const, id: player.id };
  const view = render(<PlayerCardScreen career={state} card={card} onBack={() => {}} />);
  expect(screen.queryByText(/Latest game rating/)).toBeNull();
  const played = { ...player, apps: 1, ratingSum: 6.6, recentGrades: undefined };
  view.rerender(<PlayerCardScreen career={{ ...state, squad: [played] }} card={card} onBack={() => {}} />);
  expect(screen.getByText('Averaging 6.6/10')).toBeVisible();
  expect(screen.queryByText(/Latest game rating/)).toBeNull();
  const away = { player: { ...played, recentGrades: [66] }, club: 'Hull City', fee: 1, season: state.season };
  view.rerender(<PlayerCardScreen career={{ ...state, squad: state.squad.slice(1), loanedOut: [away] }}
    card={card} onBack={() => {}} />);
  expect(screen.getByText(player.name)).toBeVisible();
  expect(screen.queryByText(/Match OVR|Latest game rating/)).toBeNull();
});

it('shows the exact goals and assists on either side of the report, including more than three goals', () => {
  const { state, report } = playNextEntry(villa(), { skipHalftime: true, noCoach: true });
  const detail = report!.detail!;
  // Small display fixture. The full report replay is exercised separately.
  detail.myRatings = [{ ...detail.myRatings[0], goals: 4, assists: 1, motm: true }];
  detail.oppRatings = [{ name: 'Visiting player', pos: 'ST', rating: 9.2, goals: 1, assists: 3 }];
  const original = JSON.stringify(report);
  const { container } = render(<MatchReportCard career={state} report={report!} clubName={state.clubName} onContinue={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'All player ratings' }));
  expect(container.querySelector('[data-cm-match-grade="mine"]')).toHaveTextContent('4 goals · 1 assist');
  expect(container.querySelector('[data-cm-match-grade="opponent"]')).toHaveTextContent('1 goal · 3 assists');
  expect(JSON.stringify(report)).toBe(original);
});
