import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NHL_OPENING_RATINGS } from '@/data/nhlOpeningRatings';
import { NHL_SCORING } from '@/data/usSeasonLedgerNhl';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { appendFoRoundHistory, type FoRoundHistory } from '@/lib/foRoundHistory';
import { keyedRng } from '@/lib/keyedRng';
import { archiveNhlFoRounds, readNhlFoRoundArchive } from '@/lib/nhlFoRoundArchive';
import { readNhlRoundScoredMatches, settleNhlFixtureGoals, type NhlSeasonGoals } from '@/lib/nhlFoRoundGoals';
import {
  initNhlLeague, nhlAiMoves, nhlOffseason, runNhlFoPlayoffs, setNhlGoalieTrial, simNhlRound, NHL_FO_ROUNDS,
} from '@/lib/nhlFrontOffice';
import { poissonDraw } from '@/lib/season/law';
import { nhlGoals } from '@/lib/season/nhlScoring';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'MTL';
const worldId = 'e'.repeat(32);
const freshGoals = (season: number): NhlSeasonGoals => ({ v: 1, season, team, rounds: [] });
const stored = () => localStorage.getItem(key)!;
const play = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const results = () => within(screen.getByRole('region', { name: 'Round results' }));
const outcomeLabels = () => within(results().getByRole('list', { name: 'Game outcomes' })).getAllByRole('listitem')
  .map(row => row.lastElementChild?.textContent);

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('NHL Front Office regular-season goal totals', () => {
  it('keeps all winner, goalie trial, injury, playoff and offseason draws exact while archiving 80 managed scores', () => {
    const opening = initNhlLeague(keyedRng('NHL goal receipts opening'), NHL_OPENING_RATINGS);
    opening.inSeasonRatings = true;
    opening.regularCalendar = createFoRegularCalendar('nhl', opening.season);
    const fowler = opening.teams[team].players.find(player => player.name === 'Jacob Fowler')!;
    const prior = setNhlGoalieTrial(opening, team, fowler.id);
    expect(prior.goalieTrial).toMatchObject({ starts: 0, goalieId: fowler.id });
    const scored = structuredClone(prior);
    scored.roundGoals = freshGoals(scored.season);
    const tapes = [[], []] as number[][];
    const rngs = tapes.map(tape => {
      const next = keyedRng('NHL full season compared draws');
      return () => { const value = next(); tape.push(value); return value; };
    });
    const leagues = [prior, scored];
    const opts = { recordGameOutcomes: true, recordInjuries: true } as const;
    let history: FoRoundHistory | null = null;
    let injuryRounds = 0, overtimeGames = 0;
    for (let round = 1; round <= NHL_FO_ROUNDS; round += 1) {
      leagues.forEach(league => { league.round = round; });
      const [earlier, awarded] = leagues.map((league, i) => simNhlRound(league, team, rngs[i], opts));
      expect(awarded).toEqual(earlier);
      if (round === 1) expect(awarded.goalieTrialLine).toContain('2 of 4 trial starts');
      if (awarded.injuryReport) injuryRounds += 1;
      const played = { team, season: scored.season, round, wins: awarded.myWins, losses: awarded.myLosses,
        otLosses: awarded.myOtLosses, gameOutcomes: awarded.gameOutcomes };
      history = appendFoRoundHistory(history, null, played, []);
      const games = readNhlRoundScoredMatches(scored.roundGoals, scored.season, team, played, worldId)!;
      expect(games).toHaveLength(4);
      games.forEach((game, i) => {
        const outcome = awarded.gameOutcomes![i];
        expect(game).toMatchObject({ version: 1, stage: 'regular', round, home: outcome.home, away: outcome.away, edition: { worldId } });
        expect(game.date).toBeUndefined();
        expect(game.homeScore > game.awayScore ? game.home : game.away).toBe(outcome.winner);
        if (outcome.overtime) {
          overtimeGames += 1;
          expect(Math.abs(game.homeScore - game.awayScore)).toBe(1);
        }
      });
      leagues.forEach((league, i) => nhlAiMoves(league, team, rngs[i]));
    }
    expect(injuryRounds).toBeGreaterThan(0);
    expect(overtimeGames).toBeGreaterThan(0);
    const [oldPlayoffs, playoffs] = leagues.map((league, i) => {
      const recap = runNhlFoPlayoffs(league, rngs[i]);
      league.champions.push({ season: league.season, team: recap.champion });
      return recap;
    });
    expect(playoffs).toEqual(oldPlayoffs);
    const archive = archiveNhlFoRounds(scored, team, history, null, playoffs)!;
    const oldArchive = archiveNhlFoRounds(prior, team, history, null, oldPlayoffs)!;
    const { roundGoals, ...otherLeagueState } = scored;
    expect(otherLeagueState).toEqual(prior);
    expect(roundGoals?.rounds).toHaveLength(20);
    expect(archive[0].roundGoals).toEqual(roundGoals);
    expect(oldArchive[0].roundGoals).toBeUndefined();
    expect(archive[0].postseason).toEqual(oldArchive[0].postseason);
    expect(archive[0].calendar).toEqual(oldArchive[0].calendar);

    const hiredElsewhere = { ...scored, roundArchive: archive };
    expect(readNhlFoRoundArchive(hiredElsewhere)).toEqual([]);
    expect(archiveNhlFoRounds(hiredElsewhere, 'BOS', null, null, playoffs)).toEqual(archive);
    leagues.forEach((league, i) => nhlOffseason(league, rngs[i], team));
    expect(tapes[0].length).toBeGreaterThan(3_000);
    expect(tapes[1]).toEqual(tapes[0]);
    const [past] = readNhlFoRoundArchive({ ...scored, roundArchive: archive });
    expect(past.rounds.map(row => readNhlRoundScoredMatches(past.roundGoals, past.season, team, row)?.length)).toEqual(Array(20).fill(4));
    const damaged = structuredClone(archive);
    const badRound = damaged[0].roundGoals!.rounds.find(row => row.games.some(game => game[5]))!;
    const bad = badRound.games.find(game => game[5])!;
    if (bad[3] > bad[4]) bad[3] += 1;
    else bad[4] += 1;
    const [damagedPast] = readNhlFoRoundArchive({ ...scored, roundArchive: damaged });
    expect(damagedPast.rounds).toEqual(past.rounds);
    expect(damagedPast.postseason).toEqual(past.postseason);
    expect(readNhlRoundScoredMatches(damagedPast.roundGoals, past.season, team, past.rounds[badRound.round - 1])).toBeUndefined();
  });

  it('matches the original role scoring tape and produces plausible neutral goal totals', () => {
    for (const { inPlay } of Object.values(NHL_SCORING)) {
      const prior = keyedRng('NHL season role law');
      const extracted = keyedRng('NHL season role law');
      for (let i = 0; i < 1_000; i += 1) {
        const below = Math.min(6, poissonDraw(inPlay - 0.65, prior));
        const margin = prior() < 0.66 ? 1 : prior() < 0.82 ? 2 : 3;
        expect(nhlGoals(inPlay, extracted)).toEqual({ below, margin });
      }
      expect(extracted()).toBe(prior());
    }
    const rng = keyedRng('NHL Front Office goal distribution');
    let goals = 0, closeRegulationGames = 0, shutouts = 0;
    const count = 8_000;
    for (let i = 0; i < count; i += 1) {
      const home = team, away = 'BOS', winner = i % 2 ? home : away, overtime = i % 4 === 0;
      const [, , , homeGoals, awayGoals] = settleNhlFixtureGoals(2026, i % 20 + 1, { fixtureIndex: i % 64, home, away, winner, overtime }, rng());
      const margin = Math.abs(homeGoals - awayGoals);
      goals += homeGoals + awayGoals;
      closeRegulationGames += Number(!overtime && margin === 1);
      shutouts += Number(homeGoals === 0 || awayGoals === 0);
    }
    expect(goals / (2 * count)).toBeGreaterThan(2.9);
    expect(goals / (2 * count)).toBeLessThan(3.2);
    expect(closeRegulationGames / (count * 0.75)).toBeGreaterThan(0.62);
    expect(closeRegulationGames / (count * 0.75)).toBeLessThan(0.70);
    expect(shutouts / count).toBeGreaterThan(0.07);
    expect(shutouts / count).toBeLessThan(0.11);
  });

  it('only displays accepted goals, retries the same receipt, and preserves winner-only saves', async () => {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL goal receipts board'));
    const first = render(<NhlFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Montreal Canadiens/ }));
    await screen.findByText('Play', { exact: true });
    const opening = stored();
    expect(JSON.parse(opening).league.roundGoals).toEqual(freshGoals(2026));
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
    expect(stored()).toBe(opening);
    const winners = outcomeLabels();
    expect(winners).toHaveLength(4);
    expect(winners.every(label => /^(Win|Loss|OT win|OT loss)$/.test(label ?? ''))).toBe(true);

    const draws = random.mock.calls.length;
    refuse = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(random.mock.calls).toHaveLength(draws);
    expect(attempts).toEqual([attempts[0], attempts[0]]);
    const accepted = stored();
    const saved = JSON.parse(accepted);
    const games = (saved.league.roundGoals as NhlSeasonGoals).rounds[0].games;
    const scored = games.map(([, home, , homeGoals, awayGoals], i) =>
      winners[i] + ' · ' + (home === team ? [homeGoals, awayGoals] : [awayGoals, homeGoals]).join('-'));
    expect(outcomeLabels()).toEqual(scored);
    expect(results().getByRole('group', { name: 'Modeled round window' }).querySelector('time')?.dateTime).toBe('2026-09-29');
    first.unmount();

    const reopen = render(<NhlFrontOfficeBoard />);
    play();
    expect(outcomeLabels()).toEqual(scored);
    expect(stored()).toBe(accepted);
    reopen.unmount();

    const corrupt = structuredClone(saved);
    corrupt.league.roundGoals.rounds[0].games[0][5] = !games[0][5];
    const damagedBytes = JSON.stringify(corrupt);
    localStorage.setItem(key, damagedBytes);
    const damaged = render(<NhlFrontOfficeBoard />);
    play();
    expect(outcomeLabels()).toEqual(winners);
    expect(results().getByText('Goal totals are unavailable for this round.')).toBeVisible();
    expect(stored()).toBe(damagedBytes);
    damaged.unmount();

    delete saved.league.roundGoals;
    const older = JSON.stringify(saved);
    localStorage.setItem(key, older);
    render(<NhlFrontOfficeBoard />);
    play();
    expect(outcomeLabels()).toEqual(winners);
    expect(results().getByText('Goal totals are unavailable for this round.')).toBeVisible();
    expect(stored()).toBe(older);
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 2' }));
    expect(JSON.parse(stored()).league.roundGoals).toBeUndefined();
  });
});
