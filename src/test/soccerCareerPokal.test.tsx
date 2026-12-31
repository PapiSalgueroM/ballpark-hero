import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GERMAN_CUP_OPENERS } from '@/data/soccerGermanCup';
import { type CareerState, type SeasonRecord, FALLBACK_CLUBS } from '@/lib/soccerCareerEngine';
import type { PlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { historicalBundesligaMembers, historicalBundesligaStrength } from '@/lib/soccerCareerHistoricalBundesliga';
import { cupFor, drawCupRun, readCupRun } from '@/lib/soccerCareerCup';
import { drawPokal, readPokalBracket, simulatePokal } from '@/lib/soccerCareerPokal';
import { savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupCalendar } from '@/lib/soccerSeasonCalendar';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import { competitionCareer, cupSeason } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

function season(variant: number, won = true) {
  const year = 2005, club = 'Bayern Munich';
  const strength = historicalBundesligaStrength(year);
  const members = historicalBundesligaMembers(year, club)!.map(team => ({
    club: team, strength: Math.round(46 + 5 * strength(team)),
  }));
  const playedLeague: PlayedLeague = {
    year, club, league: 'Bundesliga', members, edition: 'played-league-1-a' + variant,
    version: 1, rounds: [], seed: variant,
    player: { position: 'ST', goalShare: 0.3, assistShare: 0.2, appearances: Array(34).fill(null) },
  };
  const row: SeasonRecord = { ...cupSeason, year, club, clubCountry: 'Germany', playedLeague, domesticCup: won,
    cupRun: drawPokal(playedLeague, won)! };
  return JSON.parse(JSON.stringify(row)) as SeasonRecord;
}
const competition = (row: SeasonRecord) => savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
const steps = (row: SeasonRecord, index: number) => savedCupSteps(competitionCareer, row, competition(row), index);

it('keeps entrants specific to the edition, including reserve sides and the Dresden exception', () => {
  const field = (year: number) => GERMAN_CUP_OPENERS[year].flat();
  expect(GERMAN_CUP_OPENERS[2005]).toContainEqual(['Hansa Rostock II', 'Mainz']);
  expect(GERMAN_CUP_OPENERS[2005]).toContainEqual(['FC 08 Villingen', 'FC Hansa Rostock']);
  expect(field(2007)).toContain('Werder Bremen II');
  expect(field(2008)).not.toContain('Werder Bremen II');
  expect(field(2005)).toContain('LR Ahlen');
  expect(field(2009)).toContain('Rot Weiss Ahlen');
  expect(field(2012)).toContain('Dynamo Dresden');
  expect(field(2013)).not.toContain('Dynamo Dresden');
  expect([2010, 2011, 2012, 2013].map(y => field(y).includes('Leipzig'))).toEqual([false, true, false, true]);
});

it('draws only survivors, records six different dates, and leaves the global random stream alone', () => {
  const rand = vi.spyOn(Math, 'random');
  const row = season(0);
  const run = readCupRun(row)!;
  const bracket = simulatePokal(row.playedLeague!, true)!;
  expect(bracket.champion).toBe(row.club);
  expect(bracket.rounds.map(games => games.length)).toEqual([32, 16, 8, 4, 2, 1]);
  for (const [i, games] of bracket.rounds.entries()) {
    if (i) expect(games.flatMap(game => game.teams).sort()).toEqual(bracket.rounds[i - 1].map(game => game.winner).sort());
  }
  expect(run.stages.map(t => t.stage)).toEqual(['R64', 'R32', 'R16', 'QF', 'SF', 'F']);
  expect(run.stages[1]).toMatchObject({ home: false, opp: 'VfL Bochum II' });
  expect(cupCalendar([competition(row)], 34).map(m => m.afterLeague)).toEqual([0, 9, 14, 21, 29, 34]);
  expect(competition(row).matches[5]).toMatchObject({ neutral: true, result: 'Winners' });
  expect(drawPokal(row.playedLeague!, true)).toEqual(row.cupRun);
  expect(rand).not.toHaveBeenCalled();
});

it('ends the club route on an upset without losing the eventual winner', () => {
  const row = season(64, false);
  expect(competition(row).matches).toMatchObject([{ opponent: 'MSV Neuruppin', result: 'Out', goalsFor: 1, goalsAgainst: 2 }]);
  expect(steps(row, 0).at(-1)?.score).toEqual([1, 2]);
  expect(cupCalendar([competition(row)], 34)).toHaveLength(1);
  const winner = row.cupRun!.pokal!.champion;
  expect(winner).not.toBe(row.club);
  expect(competition(row).note).toContain(winner);
});

it('can show goals by both sides during extra time, then count the deciding kick separately', () => {
  const row = season(5);
  const replay = steps(row, 1);
  expect(replay.find(m => m.label === '90 minutes')?.score).toEqual([2, 2]);
  expect(replay.find(m => m.label === 'After extra time')?.score).toEqual([4, 4]);
  expect(replay.filter(m => m.shootout)).toHaveLength(9);
  expect(replay.at(-1)).toMatchObject({ score: [4, 2], shootout: true });
  expect(competition(row).matches[1].note).toContain('4-2 on penalties');
});

it('keeps the 0-0 score under a 34-kick final and lets you rewind it without writing the save', () => {
  const row = season(34);
  const career = { ...competitionCareer, seasons: [row] } as CareerState;
  const before = JSON.stringify(career);
  const view = render(<SeasonCompetitionPanel career={career} row={row} competition={competition(row)}
    navigation={null} exitLabel="Back" onClose={() => {}} />);
  fireEvent.click(view.container.querySelector('[data-centre-cup-open="5"]')!);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('Replay cup tie');
  const status = within(screen.getByRole('region', { name: 'Cup replay' })).getByRole('status');
  expect(status).toHaveTextContent('Kickoff');
  vi.useFakeTimers();
  click('2× speed');
  click('Play');
  act(() => { vi.advanceTimersByTime(1700); });
  click('Pause');
  expect(status).not.toHaveTextContent('Kickoff');
  click('Skip to end');
  expect(status).toHaveTextContent('Kick 34');
  expect(status).toHaveTextContent('15-14');
  expect(status).toHaveTextContent('Match ended 0-0');
  click('Previous moment');
  expect(status).toHaveTextContent('Kick 33');
  click('Close cup replay');
  expect(JSON.stringify(career)).toBe(before);
});

it('shows all six rounds after a first-round exit and isolates damaged scores from the club report', () => {
  const row = season(64, false);
  const career = { ...competitionCareer, seasons: [row] } as CareerState;
  const before = JSON.stringify(row);
  const panel = render(<SeasonCompetitionPanel career={career} row={row} competition={competition(row)}
    navigation={null} exitLabel="Back" onClose={() => {}} />);
  const archive = within(screen.getByRole('region', { name: 'DFB-Pokal results' }));
  const click = (name: string) => fireEvent.click(archive.getByRole('button', { name }));
  click('All 64 clubs');
  for (const [i, label] of ['Round 1', 'Round 2', 'Last 16', 'Quarters', 'Semis', 'Final'].entries()) {
    click(label);
    const games = archive.getAllByRole('listitem');
    expect(games).toHaveLength(32 >> i);
    expect(games.some(item => item.textContent?.includes(row.club))).toBe(i === 0);
  }
  expect(archive.getByRole('listitem')).toHaveTextContent('Cup winners · ' + row.cupRun!.pokal!.champion);
  click('Hide all clubs');
  expect(archive.queryByRole('listitem')).toBeNull();
  expect(JSON.stringify(row)).toBe(before);
  panel.unmount();
  row.cupRun!.pokalScores![62][2]++;
  expect(readPokalBracket(row)).toBeNull();
  expect(steps(row, 0).at(-1)?.score).toEqual([1, 2]);
  delete row.cupRun!.pokalScores;
  expect(readPokalBracket(row)).toBeNull();
  expect(competition(row).matches).toHaveLength(1);
});

it('rejects swapped opponents, a different edition, a false winner and invalid ratings', () => {
  const row = season(18);
  const mutate = (change: (r: SeasonRecord) => void) => {
    const copy = structuredClone(row);
    change(copy);
    expect(readCupRun(copy)).toBeNull();
  };
  mutate(r => { r.cupRun!.stages[0].opp = 'Leipzig'; });
  mutate(r => { r.cupRun!.pokal!.edition += 'x'; });
  mutate(r => { r.cupRun!.pokal!.champion = 'Dortmund'; });
  mutate(r => { r.cupRun!.stages[0].pensFor = 6; });
  mutate(r => { r.domesticCup = false; });
  mutate(r => { r.year = 2010; });
  mutate(r => { r.playedLeague!.members[0].strength = NaN; });
  mutate(r => { r.cupRun!.stages.pop(); });
});

it('retains the recorded score when a replay is damaged, and never backfills a legacy record', () => {
  const row = season(18);
  row.cupRun!.moments!.ties[0].shootout!.kicks += '0';
  expect(steps(row, 0)).toEqual([]);
  expect(competition(row).matches[0]).toMatchObject({ goalsFor: 1, goalsAgainst: 1 });
  expect(steps(row, 1)[0].label).toBe('Kickoff');
  delete row.cupRun!.moments;
  expect(steps(row, 1)).toEqual([]);
  const legacy = drawCupRun({ year: row.year, club: row.club, status: cupFor('Germany', row.year),
    won: true, clubs: FALLBACK_CLUBS, chance: 0.35, apps: 40, goals: 15, seedKey: 'older', includeOpening: true })!;
  expect(legacy.pokal).toBeUndefined();
  expect(legacy.moments).toBeUndefined();
  expect(readCupRun({ ...row, cupRun: legacy })).toEqual(legacy);
  expect(drawPokal({ ...row.playedLeague!, year: 2026 }, true)).toBeNull();
  expect(drawPokal({ ...row.playedLeague!, league: 'Premier League' }, true)).toBeNull();
});
