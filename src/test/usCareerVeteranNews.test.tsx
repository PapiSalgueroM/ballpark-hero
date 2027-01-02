import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UsCareerBoard from '@/components/us-career/UsCareerBoard';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { openMarketFreeAgency } from '@/lib/usCareerMarket';
import { keyedRng } from '@/lib/keyedRng';
import type { UsCareerSport } from '@/lib/usCareerSport';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => 'Tester' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: () => Promise.resolve([]) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: () => undefined }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

const sports: [UsCareerSport, string, number][] = [
  [NBA_CAREER_SPORT, 'PG', 20], [NFL_CAREER_SPORT, 'QB', 18],
  [MLB_CAREER_SPORT, 'CF', 20], [NHL_CAREER_SPORT, 'C', 21],
];
function fixture(sport: UsCareerSport, pos: string, seasons: number) {
  const rng = keyedRng('veteran-' + sport.slug);
  const c = sport.startCareer('Market Veteran', pos, sport.create.archetypes[pos][0], rng, null as never, 'now');
  sport.assignRole(c, 80, rng);
  for (let i = 0; i < seasons; i++) {
    sport.simSeason(c, 80, rng);
    sport.progress(c, rng);
  }
  // Control only the boundary. The rows and the retirement test are the game's.
  Object.assign(c, { age: 38, ovr: 85, contractYears: 0, retired: false,
    retirement: { declinedYears: [c.year - 1] }, headlines: ['Latest report', 'Earlier result'] });
  delete c.pendingRivalryEvent;
  delete c.pendingRivalryChoice;
  delete c.summer;
  const frame = { c, phase: 'season', teamQuality: 80, coach: null };
  localStorage.setItem(sport.saveKey, JSON.stringify(frame));
  return frame;
}
const mount = (sport: UsCareerSport) => render(<MemoryRouter><UsCareerBoard sport={sport} /></MemoryRouter>);
const read = (sport: UsCareerSport) => JSON.parse(localStorage.getItem(sport.saveKey)!);
const play = () => fireEvent.click(screen.getByText(/^Play the \d+ season$/, { selector: 'button' }));
const news = () => screen.getByText('News').closest('button')!;
function newsAction(name: string | RegExp) {
  const button = screen.getByText(name, { selector: 'button' });
  expect(button).toHaveRole('button');
  expect(button).toHaveAccessibleName(name);
  expect(button).toBeVisible();
  return button;
}
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('report-veteran'));
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterEach(async () => {
  cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear();
  await new Promise(resolve => setTimeout(resolve, 0));
});

describe.each(sports.map(([sport, pos, seasons]) => ({ sport, pos, seasons })))('$sport.slug veteran contracts and headlines', ({ sport, pos, seasons }) => {
  function market() {
    const frame = fixture(sport, pos, 2);
    const contractTalk = openMarketFreeAgency(frame.c, sport.slug, sport.buildFaWindow(frame.c, 80, keyedRng('report-window')));
    const bytes = JSON.stringify({ ...frame, phase: 'freeagency', contractTalk });
    localStorage.setItem(sport.saveKey, bytes);
    return { frame, bytes, contractTalk, view: mount(sport) };
  }

  it('shows News during a market, restores focus and closes without a write', () => {
    const { bytes } = market();
    fireEvent.click(news());
    expect(screen.queryByText('This week')).not.toBeNull();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(news()).toHaveFocus();
    expect(localStorage.getItem(sport.saveKey)).toBe(bytes);
    fireEvent.click(news());
    expect(screen.queryByText('This week')).not.toBeNull();
    expect(localStorage.getItem(sport.saveKey)).toBe(bytes);
  });

  it('keeps dismissed headlines off the hub after reload and restores them without changing the market', () => {
    const { frame, contractTalk, view } = market();
    fireEvent.click(news());
    fireEvent.click(newsAction('Dismiss headlines'));
    expect(read(sport).contractTalk).toEqual(contractTalk);
    expect(read(sport).c.seasons).toEqual(frame.c.seasons);
    fireEvent.click(newsAction('Close news'));
    expect(news()).toHaveTextContent('Quiet week');
    view.unmount();
    mount(sport);
    expect(news()).toHaveTextContent('Quiet week');
    fireEvent.click(news());
    fireEvent.click(newsAction(/Restore headlines/));
    expect(read(sport).c).toEqual(frame.c);
    expect(read(sport).contractTalk).toEqual(contractTalk);
  });

  it('recovers an incomplete market and missing team quality without rewriting the save on load', () => {
    const frame = fixture(sport, pos, 2);
    const bytes = JSON.stringify({ ...frame, phase: 'freeagency', teamQuality: null, contractTalk: { kind: 'freeagency' } });
    localStorage.setItem(sport.saveKey, bytes);
    const view = mount(sport);
    expect(localStorage.getItem(sport.saveKey)).toBe(bytes);
    play();
    expect(view.container.querySelector('[data-fa-window]')).not.toBeNull();
    const repaired = read(sport);
    expect(repaired.teamQuality).toBeGreaterThanOrEqual(62);
    expect(repaired.contractTalk.window.offers[0]).toMatchObject({ incumbent: true, quality: repaired.teamQuality });
    expect(repaired.c.seasons).toEqual(frame.c.seasons);
  });

  it('offers only a playable final season and a one-year signing goes straight to that season even after reload', () => {
    const frame = fixture(sport, pos, seasons);
    const view = mount(sport);
    play();
    const signed = read(sport).contractTalk.window.offers;
    expect(signed.length).toBeGreaterThan(1);
    expect(signed.every((o: { years: number }) => o.years === 1)).toBe(true);
    fireEvent.click(view.container.querySelector<HTMLButtonElement>('[data-fa-sign="0"]')!);
    const confirm = screen.queryByText('Confirm signing', { selector: 'button' });
    if (confirm) fireEvent.click(confirm);
    expect(read(sport).c.contractYears).toBe(1);
    view.unmount();
    mount(sport);
    play();
    expect(document.querySelector('[data-extension-talk]')).toBeNull();
    const finished = read(sport);
    expect(finished.c.seasons).toHaveLength(seasons + 1);
    expect(finished.c.seasons.at(-1)).toMatchObject({ year: frame.c.year, team: signed[0].team, salary: signed[0].salary });
    expect(finished.c.retired).toBe(true);
    expect(finished.contractTalk).toBeUndefined();
  });
});
