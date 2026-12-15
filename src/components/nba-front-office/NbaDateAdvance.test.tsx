import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from './NbaFrontOfficeBoard';
import { initNbaLeague, nbaTipOff, simRound, type NbaLeague } from '@/lib/nbaFrontOffice';
import { foNewSaved } from '@/lib/foStatsCodec';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { nbaDeskAfterRound, nbaStaffOf, nbaTradeWindow, NBA_DESK_KEYS, openNbaDesk } from '@/lib/nbaGmDesk';
import { withGmBlock, type GmDesk } from '@/lib/gmDesk';
import { hasPendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nba-front-office-save-v1';
const team = 'BOS';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const picker = () => screen.getByRole('combobox', { name: 'Advance through date' });
const pick = (round: number) => fireEvent.change(picker(), { target: { value: String(round) } });
const run = () => fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
const ordinary = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
const rollWithoutInjuries = () => {
  const rng = keyedRng('NBA advance mode parity');
  return () => .025 + .975 * rng();
};

function fixture(firstRound = 1, season = 2026): NbaLeague {
  const league = initNbaLeague(keyedRng('NBA date batch opening'));
  league.season = season;
  league.stats = foNewSaved(season);
  league.regularCalendar = createFoRegularCalendar('nba', league.season);
  league.inSeasonRatings = true;
  const rng = rollWithoutInjuries();
  if (firstRound > 1) nbaTipOff(league, rng, team);
  for (; league.round < firstRound; league.round++) simRound(league, team, rng);
  return league;
}

function store(league: NbaLeague, gm?: GmDesk) {
  const raw = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null,
    picksLeft: 0, trust: 100, ...(gm ? { gm } : {}) });
  localStorage.setItem(key, raw);
  return raw;
}

function open() {
  render(<NbaFrontOfficeBoard />);
  fireEvent.click(screen.getByText('Play', { exact: true }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('commits the same full save and draws as three ordinary rounds, including one-round rest', () => {
  const league = fixture(2);
  const opening = store(league, openNbaDesk(league, team));
  const draw = vi.spyOn(Math, 'random');
  open();
  const rest = screen.getByRole('combobox', { name: 'Rest a starter' });
  const starter = within(rest).getAllByRole<HTMLOptionElement>('option')[1];
  expect(starter.value).not.toBe('');
  fireEvent.change(rest, { target: { value: starter.value } });
  const before = bytes();
  expect(before).not.toBe(opening);
  draw.mockImplementation(rollWithoutInjuries());
  draw.mockClear();
  ordinary(2); ordinary(3); ordinary(4);
  const ordinaryDraws = draw.mock.calls.length;
  const expected = bytes();
  expect(read().roundHistory.rounds.map((row: { round: number }) => row.round)).toEqual([2, 3, 4]);
  expect(read().roundHistory.rounds[0].reports[0]).toContain('rested this round');
  expect(read().roundHistory.rounds[1].reports).toBeUndefined();
  expect(read().roundHistory.rounds[2].reports).toBeUndefined();
  expect(read().league.restPlan).toBeUndefined();
  expect(read().league.teams[team].wins + read().league.teams[team].losses).toBe(16);
  expect(ordinaryDraws).toBeGreaterThan(1200);
  cleanup();

  localStorage.setItem(key, before);
  open();
  expect(within(picker()).getByRole('option', { name: /Nov · Round 4/ })).toBeVisible();
  draw.mockImplementation(rollWithoutInjuries());
  draw.mockClear();
  const write = vi.spyOn(Storage.prototype, 'setItem');
  pick(4);
  expect(bytes()).toBe(before);
  run();
  expect(write.mock.calls.filter(([name]) => name === key)).toHaveLength(1);
  expect(draw.mock.calls.length).toBe(ordinaryDraws);
  const actual = bytes();
  const difference = expected.split('').findIndex((value, index) => actual[index] !== value);
  expect([actual.length, difference], `Difference: ${actual.slice(difference, difference + 80)}`).toEqual([expected.length, -1]);
  expect(screen.getByRole('button', { name: 'Play Round 5' })).toBeVisible();
  cleanup();
  open();
  const round = within(screen.getByRole('region', { name: 'Round results' }));
  fireEvent.change(round.getByRole('combobox', { name: 'Played round' }), { target: { value: '2' } });
  expect(round.getByText(/rested this round/)).toBeVisible();
  expect(bytes()).toBe(expected);
});

it('holds a silently refused date advance under its real save lock and retries the exact bytes', async () => {
  const league = fixture();
  const before = store(league);
  const grants: (() => void)[] = [];
  const request = vi.fn((_name: string, _options: LockOptions, callback: () => unknown) => new Promise(resolve => {
    grants.push(() => resolve(callback()));
  }));
  vi.stubGlobal('navigator', { locks: { request } });
  const draw = vi.spyOn(Math, 'random').mockImplementation(rollWithoutInjuries());
  open();
  const nativeSet = Storage.prototype.setItem;
  const attempted: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempted.push(value) === 1) return;
    nativeSet.call(this, name, value);
  });
  pick(3);
  run();
  expect(screen.getByRole('status')).toHaveTextContent('Saving franchise');
  expect(screen.queryByRole('region', { name: 'Round results' })).toBeNull();
  expect(bytes()).toBe(before);
  expect(hasPendingSaves()).toBe(true);
  await act(async () => { grants[0](); });
  expect(attempted).toHaveLength(1);
  expect(bytes()).toBe(before);
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(screen.queryByRole('button', { name: 'Play Round 4' })).toBeNull();
  const draws = draw.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  await act(async () => { grants[1](); });
  expect(request.mock.calls.map(([name]) => name)).toEqual(Array(2).fill(`dukb-career-save:${key}`));
  expect(attempted).toEqual([attempted[0], attempted[0]]);
  expect(bytes()).toBe(attempted[0]);
  expect(draw.mock.calls.length).toBe(draws);
  expect(hasPendingSaves()).toBe(false);
  expect(screen.getByRole('button', { name: 'Play Round 4' })).toBeVisible();
});

it('stops after a newly recorded injury and leaves recovery due at the next round', () => {
  const league = fixture(2);
  const injured = league.teams[team].players[0];
  const injuryDraw = Object.values(league.teams).flatMap(club => club.players).indexOf(injured);
  expect(injuryDraw).toBeGreaterThanOrEqual(0);
  store(league);
  open();
  let call = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => call++ === injuryDraw ? .001 : .75);
  pick(6);
  run();
  expect(read().league.round).toBe(3);
  expect(read().league.teams[team].players[0].out).toBe(3);
  expect(read().roundHistory.rounds).toMatchObject([{ round: 2, injuryReport: { entries: [[injured.id, injured.name, 3]] } }]);
  expect(screen.getByRole('status')).toHaveTextContent('Stopped after Round 2 for an injury.');
  ordinary(3);
  expect(read().league.teams[team].players[0].out).toBe(2);
});

it('stops for a real new staff offer and leaves it available before single-round play', () => {
  const league = fixture(2);
  const desk = openNbaDesk(league, team);
  const staff = nbaStaffOf(desk, league, team);
  const block = { ...staff.block };
  const posts = ['assistant', 'development', 'scouting', 'medical'] as const;
  for (const post of posts) block[post] = { ...block[post]!, level: 10, potential: 10 };
  const withExperiencedCoach = withGmBlock(desk, NBA_DESK_KEYS.staff, { ...staff, block });
  const rounds = [2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17];
  const approach = [2026, 2027, 2028].flatMap(season => rounds.map(round => ({ season, round }))).find(({ season, round }) => {
    const snapshot = { ...league, round, season };
    const result = nbaDeskAfterRound(withExperiencedCoach, snapshot, team);
    return nbaStaffOf(result.desk, snapshot, team).block.poach !== null;
  });
  expect(approach).toBeDefined();
  const approaching = fixture(approach!.round, approach!.season);
  store(approaching, withExperiencedCoach);
  open();
  vi.spyOn(Math, 'random').mockImplementation(rollWithoutInjuries());
  pick(approaching.round + 2);
  run();
  const played = read();
  expect(played.league.round).toBe(approaching.round + 1);
  const offer = nbaStaffOf(played.gm, played.league, team).block.poach;
  expect(offer).toMatchObject({ weeksLeft: expect.any(Number) });
  expect(posts).toContain(offer?.postId);
  expect(screen.getByRole('status')).toHaveTextContent(/stopped .* for a staff offer/i);
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  expect(screen.getByRole('button', { name: `Play Round ${played.league.round}` })).toBeVisible();
});

it('preserves the last trade chance and leaves the final stretch and playoffs as a separate action', () => {
  const league = fixture(10);
  store(league, openNbaDesk(league, team));
  vi.spyOn(Math, 'random').mockImplementation(rollWithoutInjuries());
  open();
  expect(within(picker()).queryByRole('option', { name: /Round 13$/ })).toBeNull();
  pick(12);
  run();
  expect(read().league.round).toBe(13);
  expect(nbaTradeWindow(read().league)).toMatchObject({ open: true, periodsLeft: 0 });
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  ordinary(13);
  expect(nbaTradeWindow(read().league).open).toBe(false);

  expect(within(picker()).queryByRole('option', { name: /Round 20$/ })).toBeNull();
  pick(19);
  run();
  expect(read().league.round).toBe(20);
  expect(read().postseason).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
  expect(read().postseason.series).toHaveLength(21);
  expect(read().league.champions).toHaveLength(1);
  expect(read().seasonsPlayed).toBe(1);
});

it('leaves early undated and malformed calendars on the ordinary round path', () => {
  for (const calendar of [undefined, { ...createFoRegularCalendar('nba', 2026)!, opening: '2026-10-21' }]) {
    const league = fixture(2);
    league.regularCalendar = calendar;
    const before = store(league);
    open();
    expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Play Round 2' })).toBeVisible();
    expect(bytes()).toBe(before);
    cleanup();
  }
});
