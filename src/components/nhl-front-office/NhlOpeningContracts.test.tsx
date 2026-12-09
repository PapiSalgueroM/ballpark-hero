import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { NHL_OPENING_RATINGS } from '@/data/nhlOpeningRatings';
import { initNhlLeague, nhlCapUsed, type NhlLeague } from '@/lib/nhlFrontOffice';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nhl-front-office-save-v1';
const savedLeague = (): NhlLeague => JSON.parse(localStorage.getItem(key)!).league;
const oilersStars = (league: NhlLeague) => ['Connor McDavid', 'Leon Draisaitl']
  .map(name => league.teams.EDM.players.find(player => player.name === name)!);
const roster = () => fireEvent.click(screen.getByText('Roster'));

describe('NHL opening contract facts', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { cleanup(); localStorage.clear(); });

  it('uses announced opening terms on a new Edmonton career while keeping the fictional payroll', async () => {
    const view = render(<NhlFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /^Edmonton Oilers\s/ }));
    await waitFor(() => expect(localStorage.getItem(key)).not.toBeNull());
    const league = savedLeague();
    const [mcdavid, draisaitl] = oilersStars(league);
    expect(oilersStars(league).map(({ years, salary, ovr }) => [years, salary, ovr])).toEqual([[2, 13.2, 93], [7, 13.2, 93]]);
    expect(nhlCapUsed(league.teams.EDM)).toBe(87.6);
    const raw = localStorage.getItem(key);
    view.unmount();
    render(<NhlFrontOfficeBoard />);
    roster();
    const mcdavidRow = within(document.querySelector<HTMLElement>(`[data-roster-row="${mcdavid.id}"]`)!);
    const draisaitlRow = within(document.querySelector<HTMLElement>(`[data-roster-row="${draisaitl.id}"]`)!);
    expect(mcdavidRow.getByText(/NHL opening deal: US\$12\.5M cap hit through 2027-28/)).toBeVisible();
    expect(draisaitlRow.getByText(/NHL opening deal: US\$14M cap hit through 2032-33/)).toBeVisible();
    expect(mcdavidRow.getByText(/Sim: \$13\.2M x2/)).toBeVisible();
    expect(draisaitlRow.getByText(/Sim: \$13\.2M x7/)).toBeVisible();
    expect(localStorage.getItem(key)).toBe(raw);
  });

  it('leaves the default league constructor and previously saved Edmonton terms intact', () => {
    const league = initNhlLeague(() => 0.5, NHL_OPENING_RATINGS);
    expect(oilersStars(league).map(player => player.years)).toEqual([3, 2]);
    const raw = JSON.stringify({ league, myTeam: 'EDM', phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 });
    localStorage.setItem(key, raw);
    render(<NhlFrontOfficeBoard />);
    roster();
    expect(screen.queryByText(/NHL opening deal/)).toBeNull();
    expect(localStorage.getItem(key)).toBe(raw);
  });

  it('withholds a damaged opening contract receipt while keeping the saved deal playable', () => {
    const league = initNhlLeague(() => 0.5, NHL_OPENING_RATINGS);
    const [mcdavid] = oilersStars(league);
    mcdavid.years = 2;
    mcdavid.openingContract = { endSeason: 2035, capHit: 99 };
    const raw = JSON.stringify({ league, myTeam: 'EDM', phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 });
    localStorage.setItem(key, raw);
    render(<NhlFrontOfficeBoard />);
    roster();
    const row = within(document.querySelector<HTMLElement>(`[data-roster-row="${mcdavid.id}"]`)!);
    expect(row.getByText(/\$13\.2M x2/)).toBeVisible();
    expect(row.queryByText(/NHL opening deal/)).toBeNull();
    expect(localStorage.getItem(key)).toBe(raw);
  });
});
