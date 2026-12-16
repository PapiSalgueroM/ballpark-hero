import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from './NbaFrontOfficeBoard';
import { initNbaLeague, NBA_ROUNDS, type NbaLeague } from '@/lib/nbaFrontOffice';
import { keyedRng } from '@/lib/keyedRng';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import type { FoRoundHistory } from '@/lib/foRoundHistory';
import type { NbaArchivedRoundSeason } from '@/lib/nbaFoRoundArchive';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nba-front-office-save-v1';
const world = '00000000000000000000000000000001';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const ordinary = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
const openPlay = () => fireEvent.click(screen.getByText('Play', { exact: true }));

const idsOf = (league: NbaLeague) => Object.values(league.teams).flatMap(club => club.players.map(player => player.id));
const injuryIds = (season: FoRoundHistory | NbaArchivedRoundSeason) =>
  season.rounds.flatMap(round => round.injuryReport?.entries.map(([id]) => id) ?? []);

async function openBoston() {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('classic NBA regular stream opening'));
  const cryptoDraw = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 1]);
    return values;
  });
  try {
    render(<NbaFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Boston Celtics/ }));
    await waitFor(() => expect(read()?.league.round).toBe(1));
  } finally {
    cryptoDraw.mockRestore();
  }
  expect(read()).toMatchObject({ worldId: world, league: { season: 2026, regularRngVersion: 1, regularCalendar: { sport: 'nba' } } });
  return { opening: bytes(), random };
}

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NbaFrontOfficeBoard />);
  expect(bytes() === raw).toBe(true);
  openPlay();
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('replays the saved opening through three rounds, including stable minimum hires, under different ambient streams', async () => {
  const { opening, random } = await openBoston();
  const beforeIds = new Set(idsOf(read().league));
  openPlay();
  random.mockReturnValue(.84).mockClear();
  ordinary(1); ordinary(2); ordinary(3);
  expect(random).not.toHaveBeenCalled();
  const ordinaryBytes = bytes();
  const settled = read();
  expect(settled.roundHistory.rounds.map((round: { round: number }) => round.round)).toEqual([1, 2, 3]);
  const rosterIds = idsOf(settled.league);
  const reserves = rosterIds.filter(id => id.startsWith(`nba-tipoff-${world}-2026-`));
  expect(reserves.length).toBeGreaterThan(20);
  expect(new Set(rosterIds).size).toBe(rosterIds.length);
  expect(reserves.every(id => !beforeIds.has(id))).toBe(true);

  reopen(opening);
  random.mockReturnValue(.11).mockClear();
  const nativeSet = Storage.prototype.setItem;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempts.push(value) === 1) return;
    nativeSet.call(this, name, value);
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Advance through date' }), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
  expect(bytes() === opening).toBe(true);
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(attempts).toHaveLength(1);
  expect(attempts[0] === ordinaryBytes).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts).toHaveLength(2);
  expect(attempts[0] === attempts[1] && bytes() === ordinaryBytes).toBe(true);
  expect(random).not.toHaveBeenCalled();
  expect(idsOf(read().league)).toEqual(rosterIds);
});

it('keeps the same world stream after a normal playoffs and draft rollover and retains the earlier archive IDs', async () => {
  const { random } = await openBoston();
  openPlay();
  random.mockImplementation(keyedRng('classic NBA postseason and draft')).mockClear();
  for (let round = 1; round < NBA_ROUNDS; round++) ordinary(round);
  expect(random).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
  const recap = read();
  expect(recap.phase).toBe('recap');
  expect(recap.roundHistory.rounds).toHaveLength(20);
  expect(recap.postseason.series).toHaveLength(21);
  expect(recap.league.postseasonRngVersion).toBe(1);
  expect(random).not.toHaveBeenCalled();
  const earlierIds = injuryIds(recap.roundHistory);
  expect(earlierIds.length).toBeGreaterThan(0);
  const franchisePlayer = recap.league.teams.BOS.players.find((player: { name: string }) => player.name === 'Jayson Tatum')!;
  expect(franchisePlayer.id).toBeTruthy();

  const answer = document.querySelector<HTMLButtonElement>('[data-gm-press] button');
  if (answer) fireEvent.click(answer);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-gm-draft-staff]')!);
  fireEvent.click(screen.getByRole('button', { name: 'Start offseason' }));
  const following = read();
  expect(following).toMatchObject({ worldId: world, phase: 'hub', league: { season: 2027, round: 1, regularRngVersion: 1,
    regularCalendar: { opening: '2027-10-20', finalDay: '2028-04-11' } } });
  const archive = following.league.roundArchive as NbaArchivedRoundSeason[];
  expect(archive).toHaveLength(1);
  expect(archive[0].rounds).toHaveLength(20);
  expect(injuryIds(archive[0])).toEqual(earlierIds);
  expect(following.league.teams.BOS.players).toEqual(expect.arrayContaining([expect.objectContaining({ id: franchisePlayer.id })]));

  const rollover = bytes();
  reopen(rollover);
  random.mockReturnValue(.93).mockClear();
  ordinary(1);
  const accepted = bytes();
  expect(random).not.toHaveBeenCalled();
  expect(read().roundHistory).toMatchObject({ season: 2027, rounds: [{ round: 1 }] });
  expect(read().league.roundArchive).toEqual(archive);
  reopen(rollover);
  random.mockReturnValue(.07).mockClear();
  ordinary(1);
  expect(random).not.toHaveBeenCalled();
  expect(bytes() === accepted).toBe(true);
}, 30_000);

it.each([true, false])('keeps the original ambient round engine for an older save with calendar %s', dated => {
  const league = initNbaLeague(keyedRng('classic legacy NBA stream'));
  if (dated) league.regularCalendar = createFoRegularCalendar('nba', league.season);
  const raw = JSON.stringify({ worldId: world, league, myTeam: 'BOS', phase: 'hub', titles: 0, seasonsPlayed: 0 });
  const random = vi.spyOn(Math, 'random').mockReturnValue(.63);
  reopen(raw);
  ordinary(1);
  expect(random.mock.calls.length).toBeGreaterThan(450);
  expect(read().league.regularRngVersion).toBeUndefined();
  expect(idsOf(read().league).some(id => id.startsWith('nba-tipoff-'))).toBe(false);
});

it('keeps the marked stream on the ordinary path when its optional calendar is damaged', async () => {
  const { opening, random } = await openBoston();
  openPlay();
  ordinary(1);
  const valid = read();
  const broken = JSON.parse(opening);
  broken.league.regularCalendar.opening = '2026-10-21';
  reopen(JSON.stringify(broken));
  expect(screen.queryByRole('combobox', { name: 'Advance through date' })).toBeNull();
  random.mockReturnValue(.95).mockClear();
  ordinary(1);
  const repairedView = read();
  expect(random).not.toHaveBeenCalled();
  expect(repairedView.league.regularCalendar.opening).toBe('2026-10-21');
  expect(repairedView).toEqual({ ...valid, league: { ...valid.league, regularCalendar: broken.league.regularCalendar } });
});

it.each([{ worldId: world, version: 2 }, { worldId: undefined, version: 1 }])
  ('holds exact bytes when the regular random stream cannot be admitted ($version)', ({ worldId, version }) => {
    const league = initNbaLeague(keyedRng('unknown NBA stream'));
    const raw = JSON.stringify({
      worldId, league: { ...league, regularRngVersion: version }, myTeam: 'BOS', phase: 'hub', titles: 0, seasonsPlayed: 0,
    });
    localStorage.setItem(key, raw);
    const writer = vi.spyOn(Storage.prototype, 'setItem');
    render(<NbaFrontOfficeBoard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your saved career has not changed');
    expect(screen.queryByText('Play', { exact: true })).toBeNull();
    expect(writer.mock.calls.some(([name]) => name === key)).toBe(false);
    expect(bytes() === raw).toBe(true);
  });
