import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NbaMyCareer from '@/pages/NbaMyCareer';
import NflMyCareerBoard from '@/components/nfl-my-career/NflMyCareerBoard';
import MlbMyCareerBoard from '@/components/mlb-my-career/MlbMyCareerBoard';
import NhlMyCareerBoard from '@/components/nhl-my-career/NhlMyCareerBoard';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));

const start = location.href;
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState({}, '', start);
});
function open(sport: string) {
  const route = '/' + sport + '-my-career';
  window.history.replaceState({}, '', route);
  const Board = sport === 'nba' ? NbaMyCareer : sport === 'nfl' ? NflMyCareerBoard : sport === 'mlb' ? MlbMyCareerBoard : NhlMyCareerBoard;
  return render(<MemoryRouter initialEntries={[route]}><Board /></MemoryRouter>);
}
const name = () => screen.getByRole('textbox', { name: 'Your player name' });
const edit = (value: string) => fireEvent.change(name(), { target: { value } });
const retry = () => fireEvent.click(screen.getByRole('button', { name: 'Retry setup save' }));

it.each(['nba', 'nfl', 'mlb', 'nhl'])('verifies %s setup, retries the latest draft and sends only consented status', sport => {
  const key = 'dukb-' + sport + '-career-creator-v1';
  const route = sport + '-my-career';
  const view = open(sport);
  edit('Last confirmed');
  const old = localStorage.getItem(key);
  expect(old).toBeTruthy();
  const set = Storage.prototype.setItem;
  let block = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, value) {
    if (block && k === key) {
      if (sport === 'nba' || sport === 'mlb') throw new DOMException('Storage full', 'QuotaExceededError');
      return;
    }
    set.call(this, k, value);
  });
  edit('Unsaved setup');
  edit('Private Player');
  expect(screen.getByRole('alert')).toHaveTextContent('Player setup hasn’t been saved');
  expect(localStorage.getItem(key)).toBe(old);
  retry();
  expect(localStorage.getItem(key)).toBe(old);
  const report = buildReportContext({}, 'footer-report-button');
  expect(report.gameScreen).toMatchObject({ phase: 'create', setup: 'unavailable' });
  expect(JSON.stringify(report)).not.toContain('Private Player');
  expect(gameScreenSummary(route, report)?.details).toContain('Setup save failed');
  expect(buildReportContext({}, 'footer-report-button', false)).not.toHaveProperty('gameScreen');
  expect(buildReportContext({}, 'footer-report-button', true, 'club-manager')).not.toHaveProperty('gameScreen');
  block = false;
  retry();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ nameInput: 'Private Player' });
  expect(localStorage.getItem(route + '-save-v1')).toBeNull();
  view.unmount();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
  open(sport);
  expect(name()).toHaveValue('Private Player');
});

it('keeps a setup from another tab even when the player retries', () => {
  open('nba');
  edit('First draft');
  const key = 'dukb-nba-career-creator-v1';
  const newer = JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), nameInput: 'Other tab' });
  localStorage.setItem(key, newer);
  edit('My second draft');
  retry();
  expect(name()).toHaveValue('My second draft');
  expect(screen.getByRole('alert')).toHaveTextContent('changed elsewhere');
  expect(localStorage.getItem(key)).toBe(newer);
  expect(buildReportContext().gameScreen).toMatchObject({ setup: 'changed' });
});

it('keeps the NBA prospect until Back to player has written a reloadable setup', async () => {
  const view = open('nba');
  edit('Returning Guard');
  const active = 'nba-my-career-save-v1', key = 'dukb-nba-career-creator-v1';
  fireEvent.click(screen.getByRole('button', { name: 'Play your road to the draft' }));
  // While the real board imports, polling every creator button for its
  // accessible name can starve the import. Wait for the handoff itself.
  await waitFor(() => expect(localStorage.getItem(active)).toBeTruthy(), { timeout: 30000 });
  const back = screen.getByRole('button', { name: /Back to player/ });
  const before = localStorage.getItem(active);
  expect(before).toBeTruthy();
  expect(JSON.parse(before!)).toMatchObject({ phase: 'prospect', prospect: { name: 'Returning Guard' } });
  expect(localStorage.getItem(key)).toBeNull();
  const set = Storage.prototype.setItem;
  const deny = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, value) {
    if (k !== key) set.call(this, k, value);
  });
  fireEvent.click(back);
  expect(screen.getByRole('alert')).toHaveTextContent('Your setup could not be saved');
  expect(buildReportContext().gameScreen).toMatchObject({ phase: 'prospect', setup: 'return' });
  expect(localStorage.getItem(active)).toBe(before);
  deny.mockRestore();
  fireEvent.click(back);
  await waitFor(() => expect(localStorage.getItem(active)).toBeNull());
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ nameInput: 'Returning Guard' });
  view.unmount();
  open('nba');
  expect(name()).toHaveValue('Returning Guard');
});
