import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initLeague, REGULAR_WEEKS, simGame } from '@/lib/frontOffice';
import { NFL_POSTSEASON, nflPlayTie, nflRoundsOf } from '@/lib/frontOfficePostseason';
import { bracketChampion, openBracket, playBracketAll, playBracketWeek } from '@/lib/gmBracket';
import { keyedRng } from '@/lib/keyedRng';
import { readNflPlayoffMatches } from '@/lib/nflPlayoffMatches';
import { archiveNflRegularSeason, readNflArchivedPlayoffRounds } from '@/lib/nflRegularSeasonArchive';
import * as matchArchive from '@/lib/simulationMatchArchive';
import { readSimulationCompetitionRules } from '@/lib/simulationCompetitionRules';
import FrontOfficeBoard from './FrontOfficeBoard';
import { NflWeekResults } from './NflWeekResults';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const worldId = 'd'.repeat(32);
const key = 'front-office-save-v1';
const stored = () => localStorage.getItem(key)!;
const isPlayoffRead = ([edition]: Parameters<typeof matchArchive.indexCompletedMatches>) => edition.competition === 'nfl-front-office-playoff-scores';

function bracketFixture() {
  const rng = keyedRng('NFL Front Office original playoff results');
  const league = initLeague(rng);
  for (let i = 0; i < REGULAR_WEEKS; i += 1) {
    league.schedule[i] = league.schedule[i].map(game => simGame(game, league.teams, rng));
    league.week += 1;
  }
  const format = NFL_POSTSEASON.formatFor(league.season)!;
  const opened = openBracket(format, league.season, NFL_POSTSEASON.seeds(league));
  const play = nflPlayTie(league.teams, rng, league.season, undefined, []);
  const first = playBracketWeek(format, opened, play);
  const completed = playBracketAll(format, first, play);
  return { league, format, opened, first, completed, team: opened.seeds[1] };
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('NFL Front Office playoff match projection', () => {
  it('admits only previously settled score rows with canonical bracket slots and no kickoff dates', () => {
    const { league, format, opened, first, completed } = bracketFixture();
    const before = JSON.stringify({ league, completed });
    expect(readNflPlayoffMatches(league, league.season, opened, worldId)?.size).toBe(0);
    const live = readNflPlayoffMatches(league, league.season, first, worldId)!;
    const all = readNflPlayoffMatches(league, league.season, completed, worldId)!;
    expect(live.size).toBe(6);
    expect(all.size).toBe(13);
    expect([...all.keys()]).toEqual(format.ties.map(tie => tie.id));
    for (const tie of format.ties) {
      const match = all.get(tie.id)!;
      const played = completed.played.find(row => row.id === tie.id)!;
      const [game] = played.games;
      expect(match).toMatchObject({
        kind: 'MatchCompleted', version: 1, id: tie.id, stage: 'postseason', round: 17 + tie.week, home: played.home, away: played.away,
        homeScore: game.homeScore, awayScore: game.awayScore, edition: { startYear: league.season, worldId },
      });
      expect(match.date).toBeUndefined();
      if (tie.week === 1) expect(live.get(tie.id)).toEqual(match);
    }
    expect(readSimulationCompetitionRules(all.get('SB')!.edition)).toMatchObject({
      version: 'nfl-front-office-playoff-scores-v1', postseason: { firstRound: 18, lastRound: 21 },
    });
    expect(nflRoundsOf(format, completed).every(round => round.games.every(game => game.week === 0))).toBe(true);
    expect(JSON.stringify({ league, completed })).toBe(before);
  });

  it('refuses duplicate, out-of-order, rival winner and unsupported bracket data', () => {
    const { league, completed } = bracketFixture();
    const duplicate = structuredClone(completed);
    duplicate.played.push(duplicate.played[0]);
    const tooEarly = structuredClone(completed);
    tooEarly.played.unshift(tooEarly.played.pop()!);
    const falseWinner = structuredClone(completed);
    const changed = falseWinner.played[0];
    const rival = completed.seeds.find(club => club !== changed.home && club !== changed.away)!;
    changed.games[0].winner = rival;
    const extraFinal = structuredClone(completed);
    const last = extraFinal.played.at(-1)!;
    last.games.push({ ...last.games[0] });
    for (const bad of [duplicate, tooEarly, falseWinner, extraFinal, { ...completed, v: 2 }]) {
      expect(readNflPlayoffMatches(league, league.season, bad)).toBeUndefined();
    }
    expect(readNflPlayoffMatches(league, 2019, { ...completed, season: 2019 })).toBeUndefined();
    expect(readNflPlayoffMatches(league, league.season, completed, 'invalid world')).toBeUndefined();
  });

  it('renders the selected live bracket and completed recap through the same reader', async () => {
    await (await import('./nflCareerKitLoad')).loadNflCareerKit();
    const { league, first, team } = bracketFixture();
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, worldId, phase: 'hub', titles: 0,
      seasonsPlayed: 0, draftClass: null, picksLeft: 0, playoffs: first, trust: 100 }));
    const initial = stored();
    const read = vi.spyOn(matchArchive, 'indexCompletedMatches');
    render(<FrontOfficeBoard />);
    fireEvent.click(screen.getByText('This week'));
    const chips = await screen.findByRole('group', { name: 'Playoff rounds' });
    fireEvent.click(within(chips).getByRole('button', { name: 'Wild Card' }));
    for (const tie of first.played) {
      const row = document.querySelector(`[data-bracket-tie="${tie.id}"]`)!;
      expect([...row.querySelectorAll('[data-bracket-score]')].map(text => text.textContent)).toEqual([
        String(tie.games[0].homeScore), String(tie.games[0].awayScore),
      ]);
    }
    expect(read.mock.calls.filter(isPlayoffRead).some(([, rows]) => rows.length === 6)).toBe(true);
    expect(stored()).toBe(initial);
    const rng = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL normal final bracket projection'));
    fireEvent.click(screen.getByRole('button', { name: /Sim the rest of the playoffs/ }));
    await waitFor(() => expect(JSON.parse(stored()).phase).toBe('recap'));
    expect(rng.mock.calls.length).toBeGreaterThan(0);
    const accepted = JSON.parse(stored());
    expect(accepted.playoffs).toBeUndefined();
    const recap = read.mock.calls.filter(isPlayoffRead).find(([, rows]) => rows.length === 13);
    expect(recap?.[1].filter(row => row.round === 18)).toHaveLength(6);
    expect(recap?.[1].find(row => row.id === 'SB')).toMatchObject({
      round: 21, homeScore: accepted.postseason.rounds.at(-1).games[0].homeScore, awayScore: accepted.postseason.rounds.at(-1).games[0].awayScore,
    });
  });

  it('reopens the same 13 recorded scores in an earlier selected season and keeps its regular rows when the bracket is damaged', () => {
    const { league, format, completed, team } = bracketFixture();
    const champion = bracketChampion(format, completed)!;
    league.champions.push({ season: league.season, team: champion });
    const archive = archiveNflRegularSeason(league, { champion, rounds: nflRoundsOf(format, completed) }, team)!;
    const next = initLeague(keyedRng('NFL next season playoff archive'));
    next.season = league.season + 1;
    next.champions = league.champions;
    next.regularSeasonArchive = archive;
    const read = vi.spyOn(matchArchive, 'indexCompletedMatches');
    const old = readNflArchivedPlayoffRounds(next, archive[0], worldId);
    expect(old.flatMap(round => round.games)).toEqual([...readNflPlayoffMatches(league, league.season, completed, worldId)!.values()]);
    expect(old.flatMap(round => round.games)).toHaveLength(13);
    const original = JSON.stringify(next);
    const view = render(<NflWeekResults league={next} team={team} worldId={worldId} />);
    fireEvent.click(screen.getByText('Playoff results', { exact: true }));
    const final = old.at(-1)!.games[0];
    const result = within(screen.getByRole('region', { name: 'Super Bowl' }));
    expect(result.getByText(`${final.home} ${final.homeScore}`)).toBeVisible();
    expect(result.getByText(`${final.awayScore} ${final.away}`)).toBeVisible();
    expect(read.mock.calls.filter(isPlayoffRead).length).toBeGreaterThan(2);
    expect(JSON.stringify(next)).toBe(original);
    const corrupt = structuredClone(next);
    const badFinal = corrupt.regularSeasonArchive![0].playoffs!.played.at(-1)!;
    badFinal.games[0].winner = badFinal.games[0].winner === badFinal.home ? badFinal.away : badFinal.home;
    expect(corrupt.regularSeasonArchive![0].playoffs).not.toEqual(archive[0].playoffs);
    const before = JSON.stringify(corrupt);
    view.rerender(<NflWeekResults league={corrupt} team={team} worldId={worldId} />);
    expect(screen.queryByText('Playoff results', { exact: true })).toBeNull();
    expect(screen.getByRole('region', { name: /Week 17 league scores/ })).toBeVisible();
    expect(JSON.stringify(corrupt)).toBe(before);
  });
});
