import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HistoricalMatchesScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_FOURTH_ROUND_LINEUPS } from '@/data/clubManagerSpain1950FourthRoundLineups';
import { SPAIN_1950_FIFTH_ROUND_LINEUPS } from '@/data/clubManagerSpain1950FifthRoundLineups';
import {
  beginHistoricalMatch, historicalMatchSaveKey, playHistoricalPeriod, readHistoricalMatch, SPAIN_1950_MATCH,
  SPAIN_1950_SECOND_ROUND_MATCHES, SPAIN_1950_THIRD_ROUND_MATCHES, SPAIN_1950_FOURTH_ROUND_MATCHES, SPAIN_1950_FIFTH_ROUND_MATCHES,
} from '@/lib/clubManagerHistoricalMatch';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';

const rounds = [
  { round: 4, date: '1950-10-01', fixtures: SPAIN_1950_FOURTH_ROUND_MATCHES, lineups: SPAIN_1950_FOURTH_ROUND_LINEUPS },
  { round: 5, date: '1950-10-08', fixtures: SPAIN_1950_FIFTH_ROUND_MATCHES, lineups: SPAIN_1950_FIFTH_ROUND_LINEUPS },
];

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it('matches both complete October start lists to the dated archive and isolates sixteen new replay keys', () => {
  const keys: string[] = [];
  for (const { round, date, fixtures, lineups } of rounds) {
    const expected = SPAIN_1950_LEAGUE_CALENDAR.find(day => day.round === round)!;
    expect(expected.date).toBe(date);
    expect(fixtures.map(({ home, away }) => ({ home, away }))).toEqual(expected.fixtures);
    expect(lineups.map(({ home, away }) => ({ home, away }))).toEqual(expected.fixtures);
    for (const { homeXI, awayXI, sources } of lineups) {
      for (const starters of [homeXI, awayXI]) {
        expect(starters).toHaveLength(11);
        expect(new Set(starters.map(({ name }) => name.trim().toLowerCase())).size).toBe(11);
      }
      expect(new Set(sources.map(source => new URL(source).hostname)).size).toBeGreaterThanOrEqual(2);
    }
    keys.push(...fixtures.map(historicalMatchSaveKey));
  }
  expect(new Set(keys).size).toBe(16);
  const madrid = SPAIN_1950_FOURTH_ROUND_LINEUPS.find(match => match.home === 'Real Madrid')!;
  expect(madrid.homeXI.map(player => player.name)).toContain('Molowny');
  expect(madrid.homeXI.map(player => player.name)).not.toContain('Montalvo');
  const bilbao = SPAIN_1950_FIFTH_ROUND_LINEUPS.find(match => match.home === 'Atlético de Bilbao')!;
  expect(bilbao.homeXI.map(player => player.name)).toContain('Garay');
  expect(bilbao.homeXI.map(player => player.name)).not.toContain('Celaya');
  const replacements = SPAIN_1950_FIFTH_ROUND_LINEUPS.flatMap(match => match.keeperChange ? [match.keeperChange] : []);
  expect(replacements).toEqual([
    { side: 'away', starter: 'Juanito', replacement: 'Ortega', minute: 81 },
    { side: 'away', starter: 'Simón', replacement: 'Lobato', minute: 20 },
  ]);
  for (const match of SPAIN_1950_FIFTH_ROUND_LINEUPS) {
    const change = match.keeperChange;
    if (!change) continue;
    const players = (change.side === 'away' ? match.awayXI : match.homeXI).map(player => player.name);
    expect(players).toContain(change.starter);
    expect(players).not.toContain(change.replacement);
  }
});

it('retains earlier saves through both October replays and shows actual keeper changes separately', async () => {
  const seed = 'b'.repeat(32);
  const earlier = [SPAIN_1950_MATCH, SPAIN_1950_SECOND_ROUND_MATCHES[1], SPAIN_1950_THIRD_ROUND_MATCHES[7]]
    .map(fixture => [historicalMatchSaveKey(fixture),
      JSON.stringify(playHistoricalPeriod(beginHistoricalMatch(seed, 'home', fixture), 0, 'attack'))] as const);
  for (const [key, bytes] of earlier) localStorage.setItem(key, bytes);
  localStorage.setItem(SAVE_KEY, 'ordinary manager sentinel');
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  const open = (round: number, date: string, fixture: string) => {
    fireEvent.click(view.getByText(`Spanish First Division round ${round} · ${date}`));
    fireEvent.click(view.getByRole('button', { name: fixture }));
  };
  const returned = () => fireEvent.click(view.getByRole('button', { name: 'Back to historical matches' }));
  open(4, '1 October 1950', 'Real Madrid vs Valencia CF');
  fireEvent.click(view.getByText('Original starting lineups'));
  expect(within(view.getByRole('list', { name: 'Real Madrid starting XI' })).getByText('Molowny')).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: 'Manage Valencia CF' }));
  fireEvent.click(await view.findByRole('button', { name: 'Play first half' }));
  fireEvent.click(await view.findByRole('button', { name: 'Play second half' }));
  const octoberOne = SPAIN_1950_FOURTH_ROUND_MATCHES.find(match => match.home === 'Real Madrid')!;
  const octoberOneKey = historicalMatchSaveKey(octoberOne);
  await waitFor(() => expect(readHistoricalMatch(localStorage.getItem(octoberOneKey)!, octoberOne)?.halves).toHaveLength(2));
  const octoberOneBytes = localStorage.getItem(octoberOneKey);
  expect((await view.findByRole('link', { name: 'Match archive' })).parentElement)
    .toHaveTextContent(/^Recorded result Real Madrid 3-2 Valencia CF\./);
  returned();

  open(5, '8 October 1950', 'Atlético de Madrid vs Real Santander');
  expect(view.getByText(/Ortega replaced Juanito in goal for Real Santander at 81 minutes/)).toBeVisible();
  returned();
  open(5, '8 October 1950', 'Atlético de Bilbao vs Celta de Vigo');
  expect(view.getByText(/Lobato replaced Simón in goal for Celta de Vigo at 20 minutes/)).toBeVisible();
  expect(view.queryByText(/no verified reserve keeper/)).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Manage Celta de Vigo' }));
  const firstHalf = await view.findByRole('button', { name: 'Play first half' });
  fireEvent.click(firstHalf);
  const secondHalf = await view.findByRole('button', { name: 'Play second half' });
  const octoberEight = SPAIN_1950_FIFTH_ROUND_MATCHES.find(match => match.home === 'Atlético de Bilbao')!;
  const octoberEightKey = historicalMatchSaveKey(octoberEight);
  const acceptedHalf = localStorage.getItem(octoberEightKey);
  const put = Storage.prototype.setItem;
  let attempted: string | undefined;
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === octoberEightKey && refuse) { attempted = value; return; }
    return put.call(this, name, value);
  });
  fireEvent.click(secondHalf);
  expect(await view.findByText('This action could not be saved. Try again.')).toBeVisible();
  expect(localStorage.getItem(octoberEightKey)).toBe(acceptedHalf);
  expect(readHistoricalMatch(attempted!, octoberEight)?.halves).toHaveLength(2);
  refuse = false;
  fireEvent.click(secondHalf);
  await waitFor(() => expect(localStorage.getItem(octoberEightKey)).toBe(attempted));
  expect((await view.findByRole('link', { name: 'Match archive' })).parentElement)
    .toHaveTextContent(/^Recorded result Atlético de Bilbao 9-4 Celta de Vigo\./);
  returned();
  open(5, '8 October 1950', 'Atlético de Bilbao vs Celta de Vigo');
  expect(view.getByLabelText('Simulated score')).toHaveTextContent('Full-time');
  expect(localStorage.getItem(octoberEightKey)).toBe(attempted);
  expect(localStorage.getItem(octoberOneKey)).toBe(octoberOneBytes);
  expect(localStorage.getItem(SAVE_KEY)).toBe('ordinary manager sentinel');
  for (const [key, bytes] of earlier) expect(localStorage.getItem(key)).toBe(bytes);
});
