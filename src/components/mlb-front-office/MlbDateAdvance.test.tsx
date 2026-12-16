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
const world = '00000000000000000000000000000009';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const picker = () => screen.getByRole('combobox', { name: 'Advance through date' });
const pick = (round: number) => fireEvent.change(picker(), { target: { value: String(round) } });
const advance = () => fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
const play = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));

function restore(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<MlbFrontOfficeBoard />);
  expect(bytes()).toBe(raw);
}

function open(raw: string) {
  restore(raw);
  fireEvent.click(screen.getByText('Play', { exact: true }));
}

function bookOpeningPlans() {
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
  return bytes();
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
  const older = JSON.parse(bookOpeningPlans());
  delete older.league.regularRngVersion;
  delete older.league.postseasonRngVersion;
  delete older.league.winterRngVersion;
  const before = JSON.stringify(older);
  open(before);
  const seed = streamFor(read().league, [false, false, false]);
  random.mockImplementation(keyedRng(seed)).mockClear();
  play(1); play(2); play(3);
  const expected = bytes();
  const expectedDraws = random.mock.results.map(draw => draw.value);
  expect(expectedDraws.length).toBeGreaterThan(300);
  const accepted = read();
  expect(accepted.league.regularRngVersion).toBeUndefined();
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

it('preserves the marked stream through accepted checkpoints, two openings and an exact dated retry', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB regular world creator'));
  const mint = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 9]);
    return values;
  });
  const before = bookOpeningPlans();
  mint.mockRestore();
  expect(read()).toMatchObject({ worldId: world, league: { regularRngVersion: 1, regularCalendar: { sport: 'mlb' } } });

  random.mockReturnValue(.12).mockClear();
  play(1);
  const checkpoint = bytes();
  const earlier = read().roundHistory.rounds[0];
  expect(earlier.reports).toEqual([
    expect.stringMatching(/played in place of.+Protected rotation/), expect.stringContaining('Bullpen card.'),
  ]);
  play(2); play(3);
  const expected = bytes();
  expect(read().league.roundRuns.rounds).toHaveLength(3);
  expect(read().roundHistory.rounds[0]).toEqual(earlier);
  expect(random).not.toHaveBeenCalled();

  open(checkpoint);
  random.mockReturnValue(.93).mockClear();
  play(2); play(3);
  expect(bytes() === expected).toBe(true);
  expect(random).not.toHaveBeenCalled();

  open(before);
  random.mockReturnValue(.41).mockClear();
  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempts.push(value) === 1) return;
    set.call(this, name, value);
  });
  pick(3);
  advance();
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(bytes() === before && attempts[0] === expected).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts.length === 2 && attempts[1] === expected && bytes() === expected).toBe(true);
  expect(random).not.toHaveBeenCalled();
  expect(read().roundHistory.rounds[0]).toEqual(earlier);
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
  const ambient = vi.spyOn(Math, 'random').mockReturnValue(.61);
  play(1);
  expect(read().league.round).toBe(2);
  expect(read().league.regularCalendar).toBeUndefined();
  expect(read().league.regularRngVersion).toBeUndefined();
  expect(ambient).toHaveBeenCalled();
});

it('keeps every final-round and October draw ambient and carries the marker through the normal winter', () => {
  const league = fixture(MLB_ROUNDS);
  league.octoberScoring = 1;
  const older = JSON.stringify({ ...JSON.parse(saveFixture(league)), worldId: world });
  const marked = JSON.stringify({ ...JSON.parse(older), league: { ...league, regularRngVersion: 1 } });
  const random = vi.spyOn(Math, 'random');
  const finish = (input: string) => {
    open(input);
    random.mockImplementation(keyedRng('MLB combined final round and October')).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Final stretch + October' }));
    expect(read().phase).toBe('recap');
    expect(read().postseason.series).toHaveLength(11);
    return { raw: bytes(), draws: random.mock.results.map(draw => draw.value) };
  };
  const previous = finish(older);
  const current = finish(marked);
  expect(previous.draws.length).toBeGreaterThan(120);
  expect(current.draws).toEqual(previous.draws);
  const comparison = JSON.parse(current.raw);
  delete comparison.league.regularRngVersion;
  expect(JSON.stringify(comparison) === previous.raw).toBe(true);

  for (const [raw, version] of [[current.raw, 1], [previous.raw, undefined]] as const) {
    restore(raw);
    random.mockImplementation(keyedRng('MLB regular policy winter'));
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    expect(read().picksLeft).toBe(2);
    for (let pick = 0; pick < 2; pick++) {
      const prospect = read().draftClass[0];
      fireEvent.click(screen.getByText(prospect.name, { exact: true }).closest('button')!);
    }
    expect(read()).toMatchObject({ phase: 'hub', worldId: world, league: { season: 2027, round: 1 } });
    expect(read().league.regularRngVersion).toBe(version);
    expect(read().league.roundArchive).toHaveLength(1);
  }
});

it.each([{ version: 2, worldId: world }, { version: 1, worldId: undefined }])(
  'leaves the exact stored franchise in place for a stream without an admitted version or identity ($version)', ({ version, worldId }) => {
    const league = fixture();
    const raw = JSON.stringify({ ...JSON.parse(saveFixture(league)), worldId, league: { ...league, regularRngVersion: version } });
    restore(raw);
    expect(screen.getByRole('alert')).toHaveTextContent('This save uses an unsupported regular-season format. It is still stored.');
    expect(screen.queryByText('Play', { exact: true })).toBeNull();
    expect(bytes()).toBe(raw);
  },
);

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
