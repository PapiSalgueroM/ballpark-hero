import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { type GmDesk } from '@/lib/gmDesk';
import { keyedRng } from '@/lib/keyedRng';
import { readNhlPlayoffScoredMatches } from '@/lib/nhlFoPlayoffGoals';
import { readNhlFoPostseason } from '@/lib/nhlFoRoundArchive';
import { NHL_FO_ROUNDS, nhlAiMoves, runNhlFoPlayoffs, setNhlGoalieTrial, simNhlRound, type NhlLeague, type NhlSeriesResult } from '@/lib/nhlFrontOffice';
import { nhlDeskAfterRound, nhlDeskEdges, nhlDeskRoundOptions } from '@/lib/nhlGmDesk';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'MTL';
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());

async function start() {
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Montreal Canadiens/ }));
  await screen.findByText('Play', { exact: true });
  return read() as { league: NhlLeague; worldId: string; gm: GmDesk };
}

function open(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByText('Play', { exact: true }));
  expect(bytes()).toBe(raw);
}

function settle(source: NhlLeague, desk: GmDesk, rng: () => number) {
  const league = structuredClone(source);
  const report = simNhlRound(league, team, rng, {
    ...nhlDeskRoundOptions(desk, league, team), recordGameOutcomes: true, recordInjuries: true,
  });
  nhlAiMoves(league, team, rng);
  return { league, report, desk: nhlDeskAfterRound(desk, league, team).desk };
}

function finalRegularTape(league: NhlLeague, desk: GmDesk) {
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const next = keyedRng(`NHL final regular playoff boundary ${attempt}`);
    const tape: number[] = [];
    const final = settle(league, desk, () => {
      const draw = next();
      tape.push(draw);
      return draw;
    });
    if (final.league.goalieTrial?.result?.kind === 'developed') return { tape, final };
  }
  throw new Error('The final-round fixture needs an actual completed goalie trial.');
}

async function showFinalAction() {
  const button = screen.getByRole('button', { name: 'Final stretch + playoffs' });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('preserves the exact final ambient round and then replays the verified bracket on its separate stream', async () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL prospective playoff opening'));
  const born = await start();
  expect(born.worldId).toMatch(/^[a-f0-9]{32}$/);
  expect(born.league.postseasonRngVersion).toBe(1);
  expect(born.league.regularRngVersion).toBe(1);
  born.league.round = NHL_FO_ROUNDS - 1;
  const goalie = born.league.teams[team].players.find(player => player.name === 'Jacob Fowler')!;
  const trial = setNhlGoalieTrial(born.league, team, goalie.id);
  expect(trial.goalieTrial?.firstRound).toBe(NHL_FO_ROUNDS - 1);
  const worldId = Array.from({ length: 64 }, (_, index) => index.toString(16).padStart(32, 'f')).find(world => {
    const rng = keyedRng(JSON.stringify(['nhl-front-office', 'regular-round', 1, world, trial.season, trial.round]));
    return settle(trial, born.gm, rng).league.goalieTrial?.starts === 2;
  })!;
  expect(worldId).toBeDefined();
  open(JSON.stringify({ ...read(), league: trial, worldId }));
  fireEvent.click(screen.getByRole('button', { name: 'Play Round 19' }));
  const checkpoint = bytes();
  const accepted19 = read();
  expect(accepted19.league.goalieTrial).toMatchObject({ starts: 2, goalieId: goalie.id });
  const { tape, final } = finalRegularTape(accepted19.league, accepted19.gm);
  const postseasonRng = keyedRng(JSON.stringify(['nhl-front-office', 'postseason', 1, worldId, final.league.season]));
  const bracket = runNhlFoPlayoffs(final.league, postseasonRng, nhlDeskEdges(final.desk, final.league, team));

  const startTape = (tail: string) => {
    const ambient = keyedRng(tail);
    let index = 0;
    random.mockImplementation(() => tape[index++] ?? ambient()).mockClear();
  };
  const tapeRead = () => random.mock.results.map(entry => entry.value);
  open(checkpoint);
  const last = await showFinalAction();
  startTape('NHL ambient playoff tail A');
  fireEvent.click(last);
  expect(tapeRead()).toEqual(tape);
  const acceptedBytes = bytes();
  const accepted = read();
  expect(accepted.league.goalieTrial).toEqual(final.league.goalieTrial);
  expect(accepted.lastRound.gameOutcomes).toEqual(final.report.gameOutcomes);
  expect(accepted.league.roundGoals.rounds).toEqual(final.league.roundGoals!.rounds);
  expect(accepted.postseason.series).toEqual(bracket.series);
  expect(accepted.postseason.champion).toBe(bracket.champion);
  expect(accepted.postseason.series).toHaveLength(15);

  const admitted = readNhlFoPostseason(accepted.postseason, accepted.league, final.league.season)!;
  expect(admitted).toEqual(bracket);
  const reports = admitted.series.flatMap((series: NhlSeriesResult, index: number) =>
    readNhlPlayoffScoredMatches(series, index, final.league.season, worldId) ?? []);
  expect(reports).toHaveLength(bracket.series.reduce((count, series) => count + series.homeWins + series.awayWins, 0));
  expect(reports.every(game => game.date === undefined && game.stage === 'postseason')).toBe(true);

  open(checkpoint);
  const retryLast = await showFinalAction();
  const put = Storage.prototype.setItem;
  const writes: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) { writes.push(value); if (refuse) return; }
    put.call(this, name, value);
  });
  startTape('NHL ambient playoff tail B');
  fireEvent.click(retryLast);
  expect(tapeRead()).toEqual(tape);
  expect(writes).toEqual([acceptedBytes]);
  expect(bytes()).toBe(checkpoint);
  expect(screen.queryByRole('region', { name: 'Modeled playoff game scores' })).toBeNull();
  refuse = false;
  random.mockImplementation(keyedRng('NHL ambient playoff retry')).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(random).not.toHaveBeenCalled();
  expect(writes).toEqual([acceptedBytes, acceptedBytes]);
  expect(bytes()).toBe(acceptedBytes);
  expect(screen.getByRole('region', { name: 'Modeled playoff game scores' })).toBeVisible();
});

it('leaves independently malformed playoff markers in the existing save error view', async () => {
  const opened = await start();
  const saved = read();
  delete saved.league.regularRngVersion;
  for (const bad of [
    { ...saved, league: { ...opened.league, regularRngVersion: undefined, postseasonRngVersion: 2 } },
    { ...saved, worldId: undefined },
  ]) {
    cleanup();
    const raw = JSON.stringify(bad);
    localStorage.setItem(key, raw);
    render(<NhlFrontOfficeBoard />);
    expect(screen.getByText('Delete unusable save')).toBeVisible();
    expect(bytes()).toBe(raw);
  }
});
