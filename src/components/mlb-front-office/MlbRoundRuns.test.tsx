import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from './MlbFrontOfficeBoard';
import { MLB_SCORING } from '@/data/usSeasonLedgerMlb';
import { appendFoRoundHistory, type FoRoundHistory } from '@/lib/foRoundHistory';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { archiveMlbFoRounds, readMlbFoRoundArchive } from '@/lib/mlbFoRoundArchive';
import { readMlbRoundScoredMatches, settleMlbFixtureRuns, type MlbSeasonRuns } from '@/lib/mlbFoRoundRuns';
import {
  initMlbLeague, mlbAiMoves, mlbOffseason, runMlbPlayoffs, setMlbRotationPlan, simMlbRound, MLB_ROUNDS,
} from '@/lib/mlbFrontOffice';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'mlb-front-office-save-v1';
const team = 'BOS';
const worldId = 'f'.repeat(32);
const openRuns = (season: number): MlbSeasonRuns => ({ v: 1, season, team, rounds: [] });
const stored = () => localStorage.getItem(key)!;
const play = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const results = () => within(screen.getByRole('region', { name: 'Round results' }));
const outcomes = () => within(results().getByRole('list', { name: 'Game outcomes' })).getAllByRole('listitem');
const scoreText = ([, home, , homeRuns, awayRuns]: MlbSeasonRuns['rounds'][number]['games'][number]) =>
  home === team ? [homeRuns, awayRuns].join('-') : [awayRuns, homeRuns].join('-');

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('MLB Front Office regular-season run scores', () => {
  it('keeps the same rosters, rotation, standings, October and random draws across a whole season', () => {
    const earlier = initMlbLeague(keyedRng('MLB scored calendar fixture'));
    earlier.inSeasonRatings = true;
    earlier.regularCalendar = createFoRegularCalendar('mlb', earlier.season);
    const scored = structuredClone(earlier);
    scored.roundRuns = openRuns(scored.season);
    const tapes = [[], []] as number[][];
    const rngs = tapes.map(tape => {
      const next = keyedRng('MLB scored versus winner-only');
      return () => { const value = next(); tape.push(value); return value; };
    });
    const reports = { recordGameOutcomes: true, recordInjuries: true } as const;
    const leagues = [earlier, scored];
    let history: FoRoundHistory | null = null;
    for (let round = 1; round <= MLB_ROUNDS; round += 1) {
      for (const league of leagues) {
        league.round = round;
        if (round === 1) Object.assign(league, setMlbRotationPlan(league, team, true));
      }
      const [before, after] = leagues.map((league, i) => simMlbRound(league, team, rngs[i], reports));
      expect(after).toEqual(before);
      const played = { team, season: scored.season, round, wins: after.myWins, losses: after.myLosses, gameOutcomes: after.gameOutcomes };
      history = appendFoRoundHistory(history, null, played, []);
      const games = readMlbRoundScoredMatches(scored.roundRuns, scored.season, team, played, worldId)!;
      expect(games).toHaveLength(6);
      expect(games.every(game => game.version === 1 && game.date === undefined && game.edition.worldId === worldId)).toBe(true);
      leagues.forEach((league, i) => mlbAiMoves(league, team, rngs[i]));
    }
    const [priorOctober, scoredOctober] = leagues.map((league, i) => {
      const october = runMlbPlayoffs(league, rngs[i], undefined, team);
      league.champions.push({ season: league.season, team: october.champion });
      return october;
    });
    expect(scoredOctober).toEqual(priorOctober);
    expect(scored.roundRuns?.rounds).toHaveLength(27);
    const archive = archiveMlbFoRounds(scored, team, history, null, scoredOctober)!;
    const olderArchive = archiveMlbFoRounds(earlier, team, history, null, priorOctober)!;
    expect(archive[0].roundRuns).toEqual(scored.roundRuns);
    expect(olderArchive[0].roundRuns).toBeUndefined();
    expect(archive[0].calendar).toEqual(olderArchive[0].calendar);
    expect(archive[0].postseason).toEqual(olderArchive[0].postseason);
    const { roundRuns, ...sameLeague } = scored;
    expect(sameLeague).toEqual(earlier);
    expect(earlier.roundRuns).toBeUndefined();
    leagues.forEach((league, i) => mlbOffseason(league, rngs[i], team));
    expect(tapes[0].length).toBeGreaterThan(2_430);
    expect(tapes[1]).toEqual(tapes[0]);
    const [past] = readMlbFoRoundArchive({ ...scored, roundArchive: archive });
    expect(past.roundRuns).toEqual(roundRuns);
    expect(past.rounds.map(row => readMlbRoundScoredMatches(past.roundRuns, past.season, team, row)?.length)).toEqual(Array(27).fill(6));
  });

  it('keeps the scored sample near the run law with regular one-run games, shutouts and double-digit games', () => {
    const rng = keyedRng('regular model judge A');
    let total = 0, oneRun = 0, shutout = 0, doubleDigits = 0;
    const games = 20_000;
    for (let i = 0; i < games; i += 1) {
      const home = team, away = 'NYY', winner = i % 2 ? home : away;
      const [, , , homeRuns, awayRuns] = settleMlbFixtureRuns(2026, i % 27 + 1, { home, away, fixtureIndex: i % 90, winner }, rng());
      total += homeRuns + awayRuns;
      oneRun += Number(Math.abs(homeRuns - awayRuns) === 1);
      shutout += Number(homeRuns === 0 || awayRuns === 0);
      doubleDigits += Number(homeRuns >= 10 || awayRuns >= 10);
    }
    expect(total / (2 * games)).toBeGreaterThan(MLB_SCORING.now - 0.1);
    expect(total / (2 * games)).toBeLessThan(MLB_SCORING.now + 0.2);
    expect(oneRun / games).toBeGreaterThan(0.24);
    expect(oneRun / games).toBeLessThan(0.31);
    expect(shutout / games).toBeGreaterThan(0.07);
    expect(shutout / games).toBeLessThan(0.12);
    expect(doubleDigits / games).toBeGreaterThan(0.1);
    expect(doubleDigits / games).toBeLessThan(0.15);
  });

  it('shows exact run scores after an opening save is accepted and withholds a corrupt round on reload', () => {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB scored board opening'));
    const view = render(<MlbFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Boston Red Sox/ }));
    const openingBytes = stored();
    expect(JSON.parse(openingBytes).league.roundRuns).toEqual(openRuns(2026));
    play();

    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key) {
        attempts.push(value);
        if (refuse) return;
      }
      set.call(this, name, value);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
    expect(attempts).toHaveLength(1);
    expect(stored()).toBe(openingBytes);
    expect(outcomes()).toHaveLength(6);
    expect(outcomes().map(row => row.lastElementChild?.textContent).every(line => /^(Win|Loss)$/.test(line ?? ''))).toBe(true);

    const draws = random.mock.calls.length;
    refuse = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(random.mock.calls).toHaveLength(draws);
    expect(attempts).toEqual([attempts[0], attempts[0]]);
    expect(stored()).toBe(attempts[0]);
    const accepted = JSON.parse(stored());
    const games = accepted.league.roundRuns.rounds[0].games as MlbSeasonRuns['rounds'][number]['games'];
    expect(outcomes().map(row => row.lastElementChild?.textContent?.split(' · ')[1])).toEqual(games.map(scoreText));
    expect(results().getByRole('group', { name: 'Modeled round window' }).querySelector('time')?.dateTime).toBe('2026-03-25');

    view.unmount();
    const reopened = render(<MlbFrontOfficeBoard />);
    play();
    expect(outcomes().map(row => row.lastElementChild?.textContent?.split(' · ')[1])).toEqual(games.map(scoreText));
    expect(stored()).toBe(attempts[0]);
    reopened.unmount();

    const corrupt = structuredClone(accepted);
    corrupt.league.roundRuns.rounds[0].games[0][4] = corrupt.league.roundRuns.rounds[0].games[0][3];
    const corruptBytes = JSON.stringify(corrupt);
    expect(corruptBytes).not.toBe(attempts[0]);
    localStorage.setItem(key, corruptBytes);
    const damaged = render(<MlbFrontOfficeBoard />);
    play();
    expect(results().getByText('Run scores are unavailable for this round.')).toBeVisible();
    expect(outcomes().map(row => row.lastElementChild?.textContent).every(line => /^(Win|Loss)$/.test(line ?? ''))).toBe(true);
    expect(stored()).toBe(corruptBytes);
    damaged.unmount();

    delete accepted.league.roundRuns;
    delete accepted.league.regularCalendar;
    const legacyBytes = JSON.stringify(accepted);
    localStorage.setItem(key, legacyBytes);
    render(<MlbFrontOfficeBoard />);
    play();
    expect(outcomes()).toHaveLength(6);
    expect(results().queryByRole('group', { name: 'Modeled round window' })).toBeNull();
    expect(results().getByText('Run scores are unavailable for this round.')).toBeVisible();
    expect(stored()).toBe(legacyBytes);
  });
});
