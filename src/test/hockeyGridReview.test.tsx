import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import HockeyGrid from '@/pages/HockeyGrid';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';
import { getTodayET } from '@/lib/dateUtils';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/GameShell', () => ({
  GameShell: ({ children, headerExtra }: React.PropsWithChildren<{ headerExtra: React.ReactNode }>) => <>{headerExtra}{children}</>,
}));
vi.mock('@/components/game/PlayerAutocomplete', () => ({
  PlayerAutocomplete: ({ onSelect }: { onSelect: (player: {name: string}) => void }) =>
    <>{['Missing', 'Both', 'Shared', 'First', 'Second', 'Neither'].map(name =>
      <button key={name} onClick={() => onSelect({name})}>{name}</button>)}</>,
}));
vi.mock('@/lib/hockeyGrid', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/hockeyGrid')>();
  const cat = (id: string) => ({ id, label: id, kind: 'franchise' });
  const player = (name: string, team: string, goals: number) => ({ name, franchises: new Set([team]), goals });
  const byNormalizedName = new Map([
    ['shared', [player('Shared', 'BOS', 0), player('Shared', 'TOR', 310)]],
    ['both', [player('Both', 'BOS', 20), player('Both', 'BOS', 300)]],
    ['first', [player('First', 'BOS', 299)]], ['second', [player('Second', 'TOR', 300)]],
    ['neither', [player('Neither', 'TOR', 299)]],
  ]);
  return {
    ...real,
    fetchHockeyGridData: async () => ({ byNormalizedName }),
    buildGridPuzzle: () => ({ rows: ['BOS','TOR','LAK'].map(cat), cols: [real.ACHIEVEMENT_POOL[1], cat('NYR'), cat('DET')] }),
  };
});

const key = () => 'hockey-grid-daily-' + getTodayET();
const daily = () => JSON.parse(localStorage.getItem(key())!);
beforeEach(() => { localStorage.clear(); history.replaceState(null, '', '/hockey-grid'); });
afterEach(() => { cleanup(); history.replaceState(null, '', '/'); localStorage.clear(); });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
async function open() {
  render(<MemoryRouter><HockeyGrid /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Answer for BOS and 300+ Career Goals' }, { timeout: 8000 }));
}

it('does not charge missing or previously used players, and accepts a matching second record', async () => {
  await open();
  click('Missing');
  expect(daily().wrong).toBe(0);
  expect(buildReportContext().gameScreen).toMatchObject({ outcome: 'missing' });
  expect(buildReportContext().gameScreen).not.toHaveProperty('player');
  click('Choose another player');
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
  click('Both');
  expect(daily().cells[0]).toEqual({ playerName: 'Both' });
  click('Answer for BOS and NYR');
  click('Both');
  expect(daily().wrong).toBe(0);
  expect(buildReportContext().gameScreen).toMatchObject({ outcome: 'duplicate' });
});

it.each([['First', 'column'], ['Second', 'row'], ['Shared', 'namesakes'], ['Neither', 'neither']])(
  'explains %s with a single charged miss, preserves the daily and clears stale reports', async (player, outcome) => {
    await open();
    click(player);
    expect(daily()).toMatchObject({ wrong: 1, cells: {} });
    const report = buildReportContext({}, 'footer-report-button');
    expect(report.gameScreen).toEqual({ mode: 'daily', cell: 1, row: 'BOS', column: '300+ Career Goals', player, outcome });
    expect(gameScreenSummary('hockey-grid', report)?.details).toContain(player + ' · One guess used');
    expect(screen.getByRole('region', { name: 'Answer review' })).toHaveTextContent('One guess used');
    click(/Unlimited/);
    expect(buildReportContext()).not.toHaveProperty('gameScreen');
    click('Answer for BOS and 300+ Career Goals');
    click('First');
    expect(buildReportContext().gameScreen).toMatchObject({ mode: 'unlimited', outcome: 'column' });
    click('hard');
    expect(buildReportContext()).not.toHaveProperty('gameScreen');
    expect(daily().wrong).toBe(1);
  });
