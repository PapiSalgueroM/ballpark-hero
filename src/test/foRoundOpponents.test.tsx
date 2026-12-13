import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { foRoundOpponentProfiles } from '@/lib/foRoundOpponentProfiles';
import { keyedRng } from '@/lib/keyedRng';
import { expectedFoOpponentRows, foRoundOpponentFixture } from '@/test/fixtures/foRoundOpponents';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const cases = [
  { sport: 'MLB', Board: MlbFrontOfficeBoard, fixtures: 6 },
  { sport: 'NHL', Board: NhlFrontOfficeBoard, fixtures: 4 },
] as const;

const openRound = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const opponents = () => screen.getByRole('region', { name: 'Round opponents' });

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe.each(cases)('$sport Front Office round opponents', ({ sport, Board, fixtures }) => {
  const key = `${sport.toLowerCase()}-front-office-save-v1`;
  const install = (state: ReturnType<typeof foRoundOpponentFixture>) => {
    const bytes = JSON.stringify(state);
    localStorage.setItem(key, bytes);
    return bytes;
  };

  it('reads each booked opponent from the saved round even without eligible relief pitchers', async () => {
    const saved = foRoundOpponentFixture(sport);
    const expected = expectedFoOpponentRows(sport, saved);
    const bytes = install(saved);
    const draw = vi.spyOn(Math, 'random').mockImplementation(keyedRng('play after opponent inspection ' + sport));
    const view = render(<Board />);
    openRound();
    expect(localStorage.getItem(key)).toBe(bytes);
    expect(draw).not.toHaveBeenCalled();
    const rows = within(opponents()).getAllByRole('listitem');
    expect(rows).toHaveLength(fixtures);
    expect(expected.some(row => row.label.startsWith('at '))).toBe(true);
    expect(expected.some(row => row.label.startsWith('vs '))).toBe(true);
    expected.forEach(({ label, record }, index) => {
      expect(within(rows[index]).getByText(label)).toBeVisible();
      expect(within(rows[index]).getByText(record)).toBeVisible();
    });
    if (sport === 'NHL') expect(expected.some(row => /[1-9] OT loss/.test(row.record))).toBe(true);
    else expect(screen.queryByText('Bullpen matchup card')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: `Play Round ${saved.league.round}` }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(key)!).league.round).toBe(saved.league.round + 1));
    const advancedBytes = localStorage.getItem(key)!;
    const advanced = JSON.parse(advancedBytes) as ReturnType<typeof foRoundOpponentFixture>;
    view.unmount();
    render(<Board />);
    openRound();
    expect(localStorage.getItem(key)).toBe(advancedBytes);
    const next = within(opponents()).getAllByRole('listitem');
    expect(next).toHaveLength(fixtures);
    expect(next.map(row => row.firstElementChild?.textContent)).not.toEqual(expected.map(row => row.label));
    expectedFoOpponentRows(sport, advanced).forEach(({ label, record }, index) => {
      expect(within(next[index]).getByText(label)).toBeVisible();
      expect(within(next[index]).getByText(record)).toBeVisible();
    });
  });

  it('keeps the earlier unbooked save and plays the existing unscheduled round', async () => {
    const legacy = foRoundOpponentFixture(sport);
    legacy.worldId = undefined;
    delete legacy.league.schedule;
    const bytes = install(legacy);
    render(<Board />);
    openRound();
    expect(screen.queryByRole('region', { name: 'Round opponents' })).toBeNull();
    expect(localStorage.getItem(key)).toBe(bytes);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('old unbooked play ' + sport));
    fireEvent.click(screen.getByRole('button', { name: `Play Round ${legacy.league.round}` }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(key)!).league.round).toBe(legacy.league.round + 1));
    const advanced = JSON.parse(localStorage.getItem(key)!);
    expect(advanced.league.schedule).toBeUndefined();
    expect(advanced.worldId).toBeUndefined();
  });
});

it('retains the NHL team identity and counts overtime in total games, with no projection from a damaged fixture', () => {
  const { league, myTeam, worldId } = foRoundOpponentFixture('NHL');
  const label = (team: string) => team;
  const current = () => foRoundOpponentProfiles(league, myTeam, 'NHL', 4, label, worldId);
  expect(current()![0].team).toEqual({
    name: 'TBL', identity: { worldId, teamRef: 'TBL' }, competition: 'NHL', season: 2026,
    record: { played: 8, wins: 4, losses: 2, overtimeLosses: 2 },
  });
  expect(foRoundOpponentProfiles(league, myTeam, 'NHL', 4, label)![0].team.identity).toBeUndefined();
  const booked = league.schedule![league.round - 1];
  const index = booked.findIndex(fixture => fixture.startsWith(myTeam + '-') || fixture.endsWith('-' + myTeam));
  expect(index).toBeGreaterThanOrEqual(0);
  booked[index] = myTeam + '-' + myTeam;
  expect(current()).toBeNull();
});

it('keeps the MLB controls and opponent rows when both relief arms are eligible', () => {
  const saved = foRoundOpponentFixture('MLB', true);
  const bytes = JSON.stringify(saved);
  localStorage.setItem('mlb-front-office-save-v1', bytes);
  render(<MlbFrontOfficeBoard />);
  openRound();
  const card = screen.getByText('Bullpen matchup card').closest('details')!;
  fireEvent.click(within(card).getByText('Bullpen matchup card'));
  expect(within(card).getAllByRole('combobox')).toHaveLength(3);
  for (const { opponent } of expectedFoOpponentRows('MLB', saved)) {
    expect(within(card).getByText(new RegExp(`(?:at|vs) ${opponent} \\(`), { selector: 'span' })).toBeInTheDocument();
  }
  expect(screen.queryByRole('region', { name: 'Round opponents' })).toBeNull();
  expect(localStorage.getItem('mlb-front-office-save-v1')).toBe(bytes);
});
