import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from './NbaFrontOfficeBoard';
import { initNbaLeague, NBA_ROUNDS, nbaAssessTax, runNbaPlayoffs, simRound, type NbaLeague } from '@/lib/nbaFrontOffice';
import { nbaDeskAfterRound, nbaDeskEdges, nbaDeskRoundOptions } from '@/lib/nbaGmDesk';
import { readNbaFoRoundArchive } from '@/lib/nbaFoRoundArchive';
import { isSavedFrontOfficePostseason } from '@/lib/frontOfficeSave';
import { nbaCloseSeasonStats } from '@/lib/nbaSeasonStats';
import { keyedRng } from '@/lib/keyedRng';
import type { FoRoundResult } from '@/lib/foRoundHistory';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nba-front-office-save-v1';
const world = '00000000000000000000000000000001';
const team = 'BOS';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const openPlay = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const finish = () => fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
const roundIdRows = (rounds: FoRoundResult[]) => rounds.map(({ round, wins, losses, injuryReport }) => (
  { round, wins, losses, ...(injuryReport ? { injuryReport } : {}) }
));

async function startBostonThroughRound19() {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('classic NBA regular stream opening'));
  const mint = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 1]);
    return values;
  });
  try {
    render(<NbaFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Boston Celtics/ }));
    await waitFor(() => expect(read()?.league.round).toBe(1));
  } finally {
    mint.mockRestore();
  }
  expect(read()).toMatchObject({ worldId: world, league: { season: 2026, regularRngVersion: 1, postseasonRngVersion: 1 } });
  openPlay();
  for (let round = 1; round < NBA_ROUNDS; round++) fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
  expect(read().roundHistory.rounds).toHaveLength(19);
  return { raw: bytes(), random };
}

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NbaFrontOfficeBoard />);
  expect(bytes() === raw).toBe(true);
}

async function advanceThroughDraft() {
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-gm-draft-staff]')!);
  fireEvent.click(screen.getByRole('button', { name: 'Start offseason' }));
  expect(read()).toMatchObject({ worldId: world, league: { season: 2027, postseasonRngVersion: 1 } });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('settles the same final recap in two documents and archives its exact bracket and regular history', async () => {
  const { raw, random } = await startBostonThroughRound19();
  const before = JSON.parse(raw);
  const expectedLeague: NbaLeague = structuredClone(before.league);
  const roundRng = keyedRng(JSON.stringify(['nba-front-office', 'regular-round', 1, world, 2026, NBA_ROUNDS]));
  const finalRound = simRound(expectedLeague, team, roundRng, {
    ...nbaDeskRoundOptions(before.gm, expectedLeague, team), recordInjuries: true,
  });
  const desk = nbaDeskAfterRound(before.gm, expectedLeague, team).desk;
  const playoffs = runNbaPlayoffs(expectedLeague, keyedRng(JSON.stringify(['nba-front-office', 'postseason', 1, world, 2026])),
    nbaDeskEdges(desk, expectedLeague, team));
  expectedLeague.champions.push({ season: 2026, team: playoffs.champion });
  const taxes = nbaAssessTax(expectedLeague);
  nbaCloseSeasonStats(expectedLeague);
  const ownTax = taxes.find(entry => entry.team === team)!;

  reopen(raw);
  openPlay();
  random.mockReturnValue(.07).mockClear();
  finish();
  expect(random).not.toHaveBeenCalled();
  const expected = bytes();
  const accepted = read();
  expect(accepted).toMatchObject({ phase: 'recap', seasonsPlayed: 1,
    postseason: { ...playoffs, tax: { bill: ownTax.bill, payroll: ownTax.payroll, line: ownTax.line, repeater: ownTax.repeater } } });
  expect(playoffs.series).toHaveLength(21);
  expect(isSavedFrontOfficePostseason(accepted.postseason, accepted.league, 'NBA')).toBe(true);
  expect(accepted.league.champions).toEqual([{ season: 2026, team: playoffs.champion }]);
  expect(accepted.league.teams).toEqual(expectedLeague.teams);
  expect(accepted.league.cap).toBe(before.league.cap);
  expect(accepted.gm).toEqual(desk);
  expect(accepted.league.teams.BOS.taxHistory.filter((entry: { season: number }) => entry.season === 2026)).toHaveLength(1);
  expect(accepted.roundHistory.rounds.slice(0, 19)).toEqual(before.roundHistory.rounds);
  expect(accepted.lastRound).toMatchObject({ round: 20, wins: finalRound.myWins, losses: finalRound.myLosses });
  expect(accepted.lastRound.injuryReport).toEqual(finalRound.injuryReport);

  reopen(raw);
  openPlay();
  random.mockReturnValue(.94).mockClear();
  const nativeSet = Storage.prototype.setItem;
  const attempts: string[] = [];
  const writer = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempts.push(value) === 1) return;
    nativeSet.call(this, name, value);
  });
  finish();
  expect(screen.queryByText(/win the 2026 title/)).toBeNull();
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(bytes() === raw).toBe(true);
  expect(attempts.length === 1 && attempts[0] === expected).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts.length === 2 && attempts[1] === expected && bytes() === expected).toBe(true);
  expect(random).not.toHaveBeenCalled();
  writer.mockRestore();

  const archive = [];
  for (const seed of ['separate draft A', 'separate draft B']) {
    reopen(expected);
    expect(screen.getByText(/win the 2026 title/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Final stretch + playoffs' })).toBeNull();
    random.mockImplementation(keyedRng(seed));
    await advanceThroughDraft();
    const next = read().league;
    expect(readNbaFoRoundArchive(next)[0]).toMatchObject({ season: 2026, team, postseason: playoffs });
    expect(next.roundArchive[0].rounds).toEqual(roundIdRows(accepted.roundHistory.rounds));
    archive.push(JSON.stringify(next.roundArchive[0]));
  }
  expect(archive[0] === archive[1]).toBe(true);
}, 30_000);

it('keeps playoffs ambient for regular-only worlds and reopens their older accepted brackets unchanged', async () => {
  const { raw, random } = await startBostonThroughRound19();
  const previous = JSON.parse(raw);
  delete previous.league.postseasonRngVersion;
  const earlier = JSON.stringify(previous);
  const decisions = [];
  for (const ambient of [.001, .999]) {
    reopen(earlier);
    openPlay();
    random.mockReturnValue(ambient).mockClear();
    finish();
    expect(random.mock.calls.length).toBeGreaterThan(20);
    expect(read().league).not.toHaveProperty('postseasonRngVersion');
    expect(read().league.regularRngVersion).toBe(1);
    decisions.push(read());
  }
  expect(decisions[0].lastRound).toEqual(decisions[1].lastRound);
  expect(decisions[0].roundHistory).toEqual(decisions[1].roundHistory);
  expect(decisions[0].postseason.champion).not.toBe(decisions[1].postseason.champion);
  expect(decisions[0].postseason.series).not.toEqual(decisions[1].postseason.series);
  const accepted = bytes();
  reopen(accepted);
  expect(screen.getByText(/win the 2026 title/)).toBeInTheDocument();
  expect(bytes() === accepted).toBe(true);
}, 20_000);

it.each([{ worldId: world, version: 2 }, { worldId: undefined, version: 1 }])
  ('holds the save when the postseason policy cannot be read ($version)', ({ worldId, version }) => {
    const league = initNbaLeague(keyedRng('unknown postseason policy'));
    const raw = JSON.stringify({ worldId, league: { ...league, postseasonRngVersion: version },
      myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0 });
    localStorage.setItem(key, raw);
    const writer = vi.spyOn(Storage.prototype, 'setItem');
    render(<NbaFrontOfficeBoard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your saved career has not changed');
    expect(screen.queryByText('Play', { exact: true })).toBeNull();
    expect(writer.mock.calls.some(([name]) => name === key)).toBe(false);
    expect(bytes() === raw).toBe(true);
  });
