import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from './MlbFrontOfficeBoard';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { initMlbLeague, isPitcher, mlbActivePlayers, mlbAiMoves, mlbDevelopmentChoices, simMlbRound,
  MLB_ROUNDS, type MlbLeague } from '@/lib/mlbFrontOffice';
import { MLB_DESK_KEYS, mlbDeskAfterRound, mlbStaffOf, mlbTradeWindow, openMlbDesk } from '@/lib/mlbGmDesk';
import { withGmBlock, type GmDesk } from '@/lib/gmDesk';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'mlb-front-office-save-v1';
const team = 'BOS';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const picker = () => screen.getByRole('combobox', { name: 'Advance through date' });
const pick = (round: number) => fireEvent.change(picker(), { target: { value: String(round) } });
const advance = () => fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
const play = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));

function open(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<MlbFrontOfficeBoard />);
  fireEvent.click(screen.getByText('Play', { exact: true }));
  expect(bytes()).toBe(raw);
}

function fixture(firstRound = 1, season = 2026) {
  const league = initMlbLeague(keyedRng('MLB date test roster'));
  league.inSeasonRatings = true;
  league.season = season;
  league.round = firstRound;
  league.regularCalendar = createFoRegularCalendar('mlb', season);
  league.roundRuns = { v: 1, season, team, rounds: [] };
  return league;
}

function saveFixture(league: MlbLeague, gm?: GmDesk) {
  return JSON.stringify({ league, myTeam: team, phase: 'hub', trust: 100, ...(gm ? { gm } : {}) });
}

/** Find a stream with an injury at the expected boundary using the real round engine. */
function streamFor(league: MlbLeague, pattern: boolean[]) {
  const seeds = Array.from({ length: 48 }, (_, index) => `MLB date test rounds ${index}`);
  const match = seeds.find(seed => {
    const snapshot = structuredClone(league);
    const rng = keyedRng(seed);
    return pattern.every(injury => {
      const result = simMlbRound(snapshot, team, rng, { recordInjuries: true, recordGameOutcomes: true });
      mlbAiMoves(snapshot, team, rng);
      snapshot.round += 1;
      return Boolean(result.injuryReport) === injury;
    });
  });
  expect(match).toBeDefined();
  return match!;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('prepares the same saved run scores, pitching receipts and draws as three ordinary rounds and retries exactly', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB date creator'));
  render(<MlbFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Boston Red Sox/ }));
  const opening: { league: MlbLeague } = read();
  const usualLineup = mlbDevelopmentChoices(opening.league, team)!.bats;
  const bench = mlbActivePlayers(opening.league.teams[team]).find(player => !isPitcher(player) && !usualLineup.includes(player) && player.ovr < 99)!;
  // Make the test bench player eligible for a development start in the fixture.
  bench.age = 23;
  bench.pot = Math.max(bench.pot, bench.ovr + 1);
  open(JSON.stringify(opening));
  fireEvent.change(screen.getByRole('combobox', { name: 'Pitching plan for Round 1' }), { target: { value: 'protect' } });
  fireEvent.click(screen.getByText('Bullpen matchup card'));
  fireEvent.change(screen.getByRole('combobox', { name: /^Games 1 and 2/ }), { target: { value: 'first' } });
  const development = screen.getByRole('combobox', { name: 'Development start' });
  const [usual, prospect] = within(development).getAllByRole<HTMLOptionElement>('option');
  expect(usual.value).toBe('');
  fireEvent.change(development, { target: { value: prospect.value } });
  const before = bytes();
  const seed = streamFor(read().league, [false, false, false]);
  random.mockImplementation(keyedRng(seed)).mockClear();
  play(1); play(2); play(3);
  const expected = bytes();
  const expectedDraws = random.mock.results.map(draw => draw.value);
  const accepted = read();
  expect(accepted.league.roundRuns.rounds.map((entry: { games: unknown[] }) => entry.games.length)).toEqual([6, 6, 6]);
  expect(accepted.roundHistory.rounds[0].reports).toEqual([
    expect.stringMatching(/played in place of.+Protected rotation/), expect.stringContaining('Bullpen card.'),
  ]);
  expect(accepted.roundHistory.rounds.slice(1).every((entry: { reports?: string[] }) => !entry.reports)).toBe(true);

  open(before);
  random.mockImplementation(keyedRng(seed)).mockClear();
  const set = Storage.prototype.setItem;
  const prepared: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) { prepared.push(value); if (refuse) return; }
    set.call(this, name, value);
  });
  expect(within(picker()).getByRole('option', { name: /Round 3/ })).toBeVisible();
  pick(3);
  advance();
  expect(bytes()).toBe(before);
  expect(prepared).toEqual([expected]);
  expect(random.mock.results.map(draw => draw.value)).toEqual(expectedDraws);
  expect(screen.getByRole('button', { name: 'Play Round 1' })).toBeVisible();
  expect(hasPendingSaves()).toBe(true);
  act(() => expect(settlePendingSaves()).toBe(false));
  refuse = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(prepared).toEqual([expected, expected, expected]);
  expect(random.mock.results.map(draw => draw.value)).toEqual(expectedDraws);
  expect(hasPendingSaves()).toBe(false);
  open(expected);
  expect(screen.getByRole('button', { name: 'Play Round 4' })).toBeVisible();
  expect(bytes()).toBe(expected);
});

it('stops at a new injury and reopens the exact round and injury receipt', () => {
  const league = fixture();
  open(saveFixture(league));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng(streamFor(league, [false, true])));
  pick(4);
  advance();
  expect(read().league.round).toBe(3);
  expect(read().roundHistory.rounds[1].injuryReport.entries.length).toBeGreaterThan(0);
  expect(screen.getByText('Stopped after Round 2 for an injury.')).toBeVisible();
  open(bytes());
  expect(screen.getByRole('button', { name: 'Play Round 3' })).toBeVisible();
  expect(read().lastRound.injuryReport.entries.length).toBeGreaterThan(0);
});

it('holds the trade window and final October boundary and keeps an undated save playable', () => {
  const league = fixture();
  const desk = openMlbDesk(league, team);
  const deadline = mlbTradeWindow(league).deadlineAfter;
  open(saveFixture({ ...league, round: deadline - 1 }, desk));
  expect(within(picker()).getAllByRole('option').map(option => (option as HTMLOptionElement).value)).toEqual(['', String(deadline)]);
  open(saveFixture({ ...league, round: MLB_ROUNDS - 2 }));
  expect(within(picker()).getAllByRole('option').map(option => (option as HTMLOptionElement).value)).toEqual(['', String(MLB_ROUNDS - 1)]);
  open(saveFixture({ ...league, round: MLB_ROUNDS }));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Final stretch + October' })).toBeVisible();
  open(saveFixture({ ...league, regularCalendar: undefined }));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  play(1);
  expect(read().league.round).toBe(2);
  expect(read().league.regularCalendar).toBeUndefined();
});

it('stops at a saved staff offer before the selected window ends', () => {
  const league = fixture();
  const desk = openMlbDesk(league, team);
  const staff = mlbStaffOf(desk, league, team);
  const block = { ...staff.block };
  const posts = ['assistant', 'development', 'scouting', 'medical'] as const;
  for (const post of posts) if (block[post]) block[post] = { ...block[post]!, level: 10, potential: 10 };
  const experienced = withGmBlock(desk, MLB_DESK_KEYS.staff, { ...staff, block });
  const rounds = Array.from({ length: mlbTradeWindow(league).deadlineAfter - 2 }, (_, i) => i + 1);
  const fixtureSlot = [2026, 2027, 2028].flatMap(season => rounds.map(round => ({ ...league, season, round }))).find(snapshot => {
    const { desk: after } = mlbDeskAfterRound(experienced, snapshot, team);
    return !!mlbStaffOf(after, snapshot, team).block.poach;
  });
  expect(fixtureSlot).toBeDefined();
  const approaching = fixture(fixtureSlot!.round, fixtureSlot!.season);
  open(saveFixture(approaching, experienced));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng(streamFor(approaching, [false])));
  pick(approaching.round + 2);
  advance();
  const saved = read();
  expect(saved.league.round).toBe(approaching.round + 1);
  expect(mlbStaffOf(saved.gm, saved.league, team).block.poach).toBeTruthy();
  expect(screen.getByText(`Stopped after Round ${approaching.round} for a staff offer.`)).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
});
