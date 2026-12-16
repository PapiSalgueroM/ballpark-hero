import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NHL_OPENING_RATINGS } from '@/data/nhlOpeningRatings';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { type GmDesk, withGmBlock } from '@/lib/gmDesk';
import { keyedRng } from '@/lib/keyedRng';
import { NHL_FO_ROUNDS, initNhlLeague, nhlAiMoves, setNhlGoalieTrial, simNhlRound, type NhlLeague } from '@/lib/nhlFrontOffice';
import { NHL_DESK_KEYS, nhlDeskAfterRound, nhlDeskRoundOptions, nhlStaffOf, nhlTradeWindow, openNhlDesk } from '@/lib/nhlGmDesk';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'MTL';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const picker = () => screen.getByRole('combobox', { name: 'Advance through date' });
const pick = (round: number) => fireEvent.change(picker(), { target: { value: String(round) } });
const advance = () => fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
const play = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
const choices = () => within(picker()).getAllByRole<HTMLOptionElement>('option').map(option => option.value);

function open(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByText('Play', { exact: true }));
  expect(bytes()).toBe(raw);
}

function fixture(round = 1, season = 2026) {
  const league = initNhlLeague(keyedRng('NHL dated test franchise'), NHL_OPENING_RATINGS);
  league.inSeasonRatings = true;
  league.round = round;
  league.season = season;
  league.regularCalendar = createFoRegularCalendar('nhl', season);
  league.roundGoals = { v: 1, season, team, rounds: [] };
  league.playoffGoalScoring = 1;
  return league;
}

const packed = (league: NhlLeague, gm?: GmDesk) =>
  JSON.stringify({ league, myTeam: team, phase: 'hub', trust: 100, ...(gm ? { gm } : {}) });

function streamFor(league: NhlLeague, injuries: boolean[], desk?: GmDesk) {
  const seeds = Array.from({ length: 64 }, (_, index) => `NHL dated test stream ${index}`);
  const seed = seeds.find(name => {
    const next = structuredClone(league);
    const rng = keyedRng(name);
    let gm = desk;
    return injuries.every(injured => {
      const report = simNhlRound(next, team, rng, {
        ...(gm ? nhlDeskRoundOptions(gm, next, team) : undefined), recordGameOutcomes: true, recordInjuries: true,
      });
      nhlAiMoves(next, team, rng);
      if (gm) gm = nhlDeskAfterRound(gm, next, team).desk;
      next.round += 1;
      return Boolean(report.injuryReport) === injured;
    });
  });
  expect(seed).toBeDefined();
  return seed!;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('matches three ordinary rounds including goalie development and goals, and retries the exact one-write snapshot', async () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL dated opening'));
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Montreal Canadiens/ }));
  await screen.findByText('Play', { exact: true });
  const created = read();
  const opening: NhlLeague = created.league;
  delete opening.regularRngVersion;
  delete opening.postseasonRngVersion;
  const fowler = opening.teams[team].players.find(player => player.name === 'Jacob Fowler')!;
  const tried = setNhlGoalieTrial(opening, team, fowler.id);
  expect(tried.goalieTrial?.firstRound).toBe(1);
  const before = JSON.stringify({ ...created, league: tried });
  const seed = streamFor(tried, [false, false, false], created.gm);
  open(before);
  random.mockImplementation(keyedRng(seed)).mockClear();
  play(1); play(2); play(3);
  const accepted = bytes();
  const draws = random.mock.results.map(result => result.value);
  expect(read().league.goalieTrial).toMatchObject({ starts: 4, result: { kind: 'developed' } });
  expect(read().roundHistory.rounds[0].reports[0]).toContain('2 of 4 trial starts');
  expect(read().roundHistory.rounds[1].reports[0]).toContain('made 4 trial starts');
  expect(read().league.roundGoals.rounds.map((row: { games: unknown[] }) => row.games.length)).toEqual([4, 4, 4]);

  open(before);
  random.mockImplementation(keyedRng(seed)).mockClear();
  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) { attempts.push(value); if (refuse) return; }
    set.call(this, name, value);
  });
  expect(within(picker()).getByRole('option', { name: /Oct.*2026 · Round 3/ })).toBeVisible();
  pick(3);
  advance();
  expect(attempts).toEqual([accepted]);
  expect(bytes()).toBe(before);
  expect(random.mock.results.map(result => result.value)).toEqual(draws);
  expect(screen.getByRole('button', { name: 'Play Round 1' })).toBeVisible();
  expect(screen.queryByRole('list', { name: 'Game outcomes' })).toBeNull();
  expect(hasPendingSaves()).toBe(true);
  act(() => expect(settlePendingSaves()).toBe(false));
  refuse = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts).toEqual([accepted, accepted, accepted]);
  expect(random.mock.results.map(result => result.value)).toEqual(draws);
  expect(hasPendingSaves()).toBe(false);
  open(accepted);
  expect(screen.getByRole('button', { name: 'Play Round 4' })).toBeVisible();
  expect(within(screen.getByRole('list', { name: 'Game outcomes' })).getAllByRole('listitem')).toHaveLength(4);
});

it('ends the batch after the first new club injury and retains that receipt', () => {
  const league = fixture();
  open(packed(league));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng(streamFor(league, [false, true])));
  pick(4);
  advance();
  expect(read().league.round).toBe(3);
  expect(read().roundHistory.rounds.map((row: { round: number }) => row.round)).toEqual([1, 2]);
  expect(read().lastRound.injuryReport.entries.length).toBeGreaterThan(0);
  expect(screen.getByText('Stopped after Round 2 for an injury.')).toBeVisible();
  const accepted = bytes();
  open(accepted);
  expect(screen.getByRole('button', { name: 'Play Round 3' })).toBeVisible();
  expect(screen.getByRole('list', { name: 'Recorded injuries' })).toBeVisible();
  expect(bytes()).toBe(accepted);
});

it('keeps the trade and playoff decisions separate and preserves the earlier ordinary action', () => {
  const league = fixture();
  const desk = openNhlDesk(league, team);
  const deadline = nhlTradeWindow(league).deadlineAfter;
  open(packed({ ...league, round: deadline - 1 }, desk));
  expect(choices()).toEqual(['', String(deadline)]);
  open(packed({ ...league, round: deadline + 1 }, desk));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Play Round 16' })).toBeVisible();
  open(packed({ ...league, round: NHL_FO_ROUNDS - 2 }));
  expect(choices()).toEqual(['', String(NHL_FO_ROUNDS - 1)]);
  open(packed({ ...league, round: NHL_FO_ROUNDS }));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Final stretch + playoffs' })).toBeVisible();
  open(packed({ ...league, regularCalendar: undefined }));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  play(1);
  expect(read().league.round).toBe(2);
  expect(read().league.regularCalendar).toBeUndefined();

  const partial = structuredClone(league);
  partial.schedule![2].pop();
  open(packed(partial));
  expect(choices()).toEqual(['', '2']);
});

it('stops at a newly actionable staff approach and keeps the pending decision available', () => {
  const league = fixture();
  const gm = openNhlDesk(league, team);
  const staff = nhlStaffOf(gm, league, team);
  const block = { ...staff.block };
  for (const post of ['specialTeams', 'goalie', 'scouting', 'medical'] as const) {
    if (block[post]) block[post] = { ...block[post]!, level: 10, potential: 10 };
  }
  const experienced = withGmBlock(gm, NHL_DESK_KEYS.staff, { ...staff, block });
  const slots = [2026, 2027, 2028].flatMap(season => Array.from({ length: 12 }, (_, i) => ({ season, round: i + 1 })));
  const approach = slots.find(({ season, round }) => {
    const next = { ...league, season, round };
    const after = nhlDeskAfterRound(experienced, next, team).desk;
    return !!nhlStaffOf(after, next, team).block.poach;
  })!;
  expect(approach).toBeDefined();
  const before = fixture(approach.round, approach.season);
  open(packed(before, experienced));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng(streamFor(before, [false], experienced)));
  pick(before.round + 2);
  advance();
  expect(read().league.round).toBe(before.round + 1);
  expect(nhlStaffOf(read().gm, read().league, team).block.poach).toBeTruthy();
  expect(screen.getByText(`Stopped after Round ${before.round} for a staff offer.`)).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  open(bytes());
  expect(nhlStaffOf(read().gm, read().league, team).block.poach).toBeTruthy();
});

it('preserves an accepted peer save while the dated result is waiting for retry', () => {
  const league = fixture();
  const before = packed(league);
  open(before);
  const rng = vi.spyOn(Math, 'random').mockImplementation(keyedRng(streamFor(league, [false, false])));
  const set = Storage.prototype.setItem;
  const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name !== key) set.call(this, name, value);
  });
  pick(2);
  advance();
  expect(bytes()).toBe(before);
  expect(refused.mock.calls).toHaveLength(1);
  const draws = rng.mock.calls.length;
  const peer = JSON.stringify({ ...JSON.parse(before), trust: 71 });
  set.call(localStorage, key, peer);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(screen.getByText(/This franchise changed in another tab/)).toBeVisible();
  expect(bytes()).toBe(peer);
  expect(rng.mock.calls).toHaveLength(draws);
  expect(refused.mock.calls).toHaveLength(1);
  expect(hasPendingSaves()).toBe(false);
});
