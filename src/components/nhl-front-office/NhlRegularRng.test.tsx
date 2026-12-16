import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { type GmDesk } from '@/lib/gmDesk';
import { keyedRng } from '@/lib/keyedRng';
import { NHL_FO_ROUNDS, nhlAiMoves, setNhlGoalieTrial, simNhlRound, type NhlLeague } from '@/lib/nhlFrontOffice';
import { nhlDeskAfterRound, nhlDeskRoundOptions, nhlStaffOf } from '@/lib/nhlGmDesk';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'MTL';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const play = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
const through = (round: number) => {
  fireEvent.change(screen.getByRole('combobox', { name: 'Advance through date' }), { target: { value: String(round) } });
  fireEvent.click(screen.getByRole('button', { name: 'Play through date' }));
};

function open(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByText('Play', { exact: true }));
  expect(bytes()).toBe(raw);
}

async function start() {
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Montreal Canadiens/ }));
  await screen.findByText('Play', { exact: true });
  return read() as { league: NhlLeague; worldId: string; gm: GmDesk };
}

function project(league: NhlLeague, openingDesk: GmDesk, worldId: string, count: number) {
  const draft = structuredClone(league);
  let desk = openingDesk;
  const rounds = Array.from({ length: count }, () => {
    const rng = keyedRng(JSON.stringify(['nhl-front-office', 'regular-round', 1, worldId, draft.season, draft.round]));
    const report = simNhlRound(draft, team, rng, {
      ...nhlDeskRoundOptions(desk, draft, team), recordGameOutcomes: true, recordInjuries: true,
    });
    nhlAiMoves(draft, team, rng);
    desk = nhlDeskAfterRound(desk, draft, team).desk;
    const offer = nhlStaffOf(desk, draft, team).block.poach;
    draft.round += 1;
    return { report, offer };
  });
  return { draft, desk, rounds };
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('replays the same scores, goalie starts and desk state through ordinary rounds, a date batch, and a midway restart', async () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL prospective real opening'));
  const founded = await start();
  expect(founded.worldId).toMatch(/^[a-f0-9]{32}$/);
  expect(founded.league.regularRngVersion).toBe(1);
  expect(founded.league.regularCalendar).toEqual(createFoRegularCalendar('nhl', 2026));
  const fowler = founded.league.teams[team].players.find(player => player.name === 'Jacob Fowler')!;
  const starting = setNhlGoalieTrial(founded.league, team, fowler.id);
  expect(starting.goalieTrial?.goalieId).toBe(fowler.id);
  const world = Array.from({ length: 64 }, (_, i) => i.toString(16).padStart(32, 'd')).find(worldId => {
    const outcome = project(starting, founded.gm, worldId, 3);
    return outcome.rounds.every(({ report, offer }) => !report.injuryReport && !offer)
      && outcome.draft.goalieTrial?.result?.kind === 'developed';
  })!;
  expect(world).toBeDefined();
  const expected = project(starting, founded.gm, world, 3);
  const unplayed = JSON.stringify({ ...read(), worldId: world, league: starting });

  open(unplayed);
  random.mockImplementation(keyedRng('NHL interrupted ambient stream one')).mockClear();
  play(1);
  const checkpoint = bytes();
  expect(random).not.toHaveBeenCalled();
  Math.random();
  random.mockClear();
  play(2); play(3);
  expect(random).not.toHaveBeenCalled();
  const ordinary = bytes();
  expect(read().league).toEqual(expected.draft);
  expect(read().gm).toEqual(expected.desk);
  expect(read().roundHistory.rounds.map((row: { gameOutcomes: unknown }) => row.gameOutcomes))
    .toEqual(expected.rounds.map(({ report }) => report.gameOutcomes));
  expect(read().league.roundGoals.rounds.flatMap((round: { games: unknown[] }) => round.games)).toHaveLength(12);
  expect(read().league.goalieTrial).toMatchObject({ starts: 4, result: { kind: 'developed' } });

  open(unplayed);
  random.mockImplementation(keyedRng('NHL interrupted ambient stream two')).mockClear();
  const put = Storage.prototype.setItem;
  const attempts: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) { attempts.push(value); if (refuse) return; }
    put.call(this, name, value);
  });
  through(3);
  expect(random).not.toHaveBeenCalled();
  expect(attempts).toEqual([ordinary]);
  expect(bytes()).toBe(unplayed);
  Math.random(); Math.random();
  random.mockClear();
  refuse = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(random).not.toHaveBeenCalled();
  expect(attempts).toEqual([ordinary, ordinary]);
  expect(bytes()).toBe(ordinary);

  open(checkpoint);
  random.mockImplementation(keyedRng('NHL interrupted ambient stream three')).mockClear();
  through(3);
  expect(random).not.toHaveBeenCalled();
  expect(bytes()).toBe(ordinary);
  expect(screen.getByRole('button', { name: 'Play Round 4' })).toBeVisible();
});

it('uses the marked round stream to retain the original injury boundary and staff state', async () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL prospective injury fixture'));
  const opening = await start();
  const world = Array.from({ length: 64 }, (_, i) => i.toString(16).padStart(32, 'e')).find(worldId => {
    const check = project(opening.league, opening.gm, worldId, 2);
    return !check.rounds[0].report.injuryReport && check.rounds[1].report.injuryReport !== undefined
      && check.rounds.every(({ offer }) => !offer);
  })!;
  expect(world).toBeDefined();
  const expected = project(opening.league, opening.gm, world, 2);
  open(JSON.stringify({ ...read(), worldId: world }));
  through(4);
  expect(read().league).toEqual(expected.draft);
  expect(read().lastRound.injuryReport).toEqual(expected.rounds[1].report.injuryReport);
  expect(read().gm).toEqual(expected.desk);
  expect(screen.getByText('Stopped after Round 2 for an injury.')).toBeVisible();
});

it('keeps the combined last round and playoffs on the previous ambient tape', async () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL prospective final opening'));
  const opening = await start();
  const before = { ...read(), league: { ...opening.league, round: NHL_FO_ROUNDS } };
  delete before.league.postseasonRngVersion;
  let baseline: unknown;
  let tape: unknown[] = [];
  for (const marked of [false, true]) {
    const row = structuredClone(before);
    if (!marked) delete row.league.regularRngVersion;
    open(JSON.stringify(row));
    const last = screen.getByRole('button', { name: 'Final stretch + playoffs' });
    await waitFor(() => expect(last).toBeEnabled());
    random.mockImplementation(keyedRng('NHL ambient season closing')).mockClear();
    fireEvent.click(last);
    const accepted = read();
    expect(accepted.postseason.series).toHaveLength(15);
    expect(accepted.league.roundGoals.rounds.at(-1).games).toHaveLength(4);
    const draws = random.mock.results.map(result => result.value);
    expect(draws.length).toBeGreaterThan(500);
    if (!marked) { baseline = accepted; tape = draws; }
    else {
      expect(accepted.league.regularRngVersion).toBe(1);
      delete accepted.league.regularRngVersion;
      expect(accepted).toEqual(baseline);
      expect(draws).toEqual(tape);
    }
  }
});

it('holds the source bytes for an unsupported RNG version or missing world identity', async () => {
  const started = await start();
  const saved = read();
  delete saved.league.postseasonRngVersion;
  for (const before of [
    JSON.stringify({ ...saved, league: { ...started.league, regularRngVersion: 2 } }),
    JSON.stringify({ ...saved, worldId: undefined }),
  ]) {
    cleanup();
    localStorage.setItem(key, before);
    render(<NhlFrontOfficeBoard />);
    expect(screen.getByText('Delete unusable save')).toBeVisible();
    expect(bytes()).toBe(before);
  }
});
