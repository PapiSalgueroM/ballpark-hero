import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CareerState, SeasonRecord, UCLResult } from '@/lib/soccerCareerEngine';
import { recordedCupTotals, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { cupFor, drawCupRun, readCupRun } from '@/lib/soccerCareerCup';
import { cupShotTotals, recordCupMoments, savedCupMoments } from '@/lib/soccerCareerCupMoments';
import { FALLBACK_CLUBS } from '@/lib/soccerCareerEngine';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { playContinentalFinal, previewContinentalFinal } from '@/lib/soccerCareerContinentalShootout';
import { clubWorldCup2025Campaign } from '@/lib/soccerClubWorldCup';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import { clubCampaign, competitionCareer, cupSeason, neutralFinalCampaign } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it('credits saves to the other side and hides future attempts', () => {
  const shots = [[2, 0, 'wide'], [21, 1, 'save'], [45, 0, 'goal'], [56, 0, 'block'], [98, 1, 'save']] as const;
  expect(cupShotTotals(shots, 45)).toEqual({ shots: [2, 1], onTarget: [1, 1], saves: [1, 0], goals: [1, 0] });
  expect(cupShotTotals(shots)).toEqual({ shots: [3, 2], onTarget: [1, 2], saves: [2, 0], goals: [1, 0] });
});

it('counts only recorded cup games and leaves shootout kicks out of club totals', () => {
  expect(recordedCupTotals(cupSeason)).toBeNull();
  const row = structuredClone(cupSeason);
  const cup = row.cupRun!;
  const moments = recordCupMoments(cup, row.year, row.club, 'cup-check', true)!;
  const final = moments.ties.at(-1)!;
  expect(final.shootout).toBeDefined();
  cup.moments = { ...moments, ties: [final] };
  const held = JSON.parse(JSON.stringify(row)) as SeasonRecord;
  const shots = final.shots.filter(([, side]) => !side).length;
  const saves = final.shots.filter(([, side, kind]) => side && kind === 'save').length;
  const onTarget = final.shots.filter(([, side, kind]) => !side && (kind === 'goal' || kind === 'save')).length;
  expect(recordedCupTotals(held)).toEqual({ games: 1, shots, saves, onTarget, goals: 1 });
  const summary = domesticSteps(held, 3).find(s => s.label === 'After extra time')!;
  expect(summary.detail).toContain('Saves ' + saves + '-' + (onTarget - 1));
  held.cupRun!.moments!.ties.push(final);
  expect(recordedCupTotals(held)).toBeNull();
});

function shootout(): SeasonRecord {
  const run: UCLResult = { ...neutralFinalCampaign, result: 'Winner', cup: 'ucl',
    matches: [{ ...neutralFinalCampaign.matches[0], goalsAgainst: 2, aggFor: 2, aggAgainst: 2, decidedBy: 'penalties',
      afterExtraTime: true, etFor: 1, etAgainst: 1, pensFor: 4, pensAgainst: 3 }] };
  const preview = previewContinentalFinal(run, cupSeason.year, cupSeason.club, 0)!;
  const result = playContinentalFinal(run, cupSeason.year, cupSeason.club, 0, preview.id, 'left')!;
  return { ...cupSeason, championsLeague: true, clubCupRun: result };
}

function open(row: SeasonRecord, id: 'domestic' | 'club', index: number) {
  const career = { ...competitionCareer, seasons: [row] } as CareerState;
  const competition = savedSeasonCompetitions(career, row).find(c => c.id === id)!;
  const view = render(<SeasonCompetitionPanel career={career} row={row} competition={competition}
    navigation={null} exitLabel="Back" onClose={() => {}} />);
  fireEvent.click(view.container.querySelector(`[data-centre-cup-open="${index}"]`)!);
  return view;
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const status = () => within(screen.getByRole('region', { name: 'Cup replay' })).getByRole('status');
const clubSteps = (row: SeasonRecord, index: number) =>
  savedCupSteps(competitionCareer, row, savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'club')!, index);

const domesticSteps = (row: SeasonRecord, index: number) =>
  savedCupSteps(competitionCareer, row, savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!, index);

it('records the modern opening, quarters, semi and final on their own stream and reconciles shot totals after reload', () => {
  const draw = vi.spyOn(Math, 'random');
  const input = { status: cupFor('England', 2027), club: 'Arsenal', year: 2027, won: true, chance: .3,
    clubs: FALLBACK_CLUBS, goals: 14, apps: 42, seedKey: 'domestic-calendar', includeOpening: true, recordMoments: true };
  const run = drawCupRun(input)!;
  expect(run.moments?.ties.map(t => t.stage)).toEqual(['early', 'QF', 'SF', 'F']);
  const row = JSON.parse(JSON.stringify({ ...cupSeason, cupRun: run })) as SeasonRecord;
  const old = drawCupRun({ ...input, includeOpening: false })!;
  expect(old.moments).toBeUndefined();
  expect(run.stages).toEqual(old.stages);
  expect(run.final).toEqual(old.final);
  expect(drawCupRun(input)).toEqual(run);
  expect(drawCupRun({ ...input, year: 2025 })!.moments).toBeUndefined();
  const competition = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
  for (const [index, match] of competition.matches.entries()) {
    const steps = domesticSteps(row, index);
    const summary = steps.filter(s => !s.shootout).at(-1)!;
    expect(steps[0]).toMatchObject({ label: 'Kickoff', score: [0, 0] });
    expect(steps.filter(s => s.label === 'Half-time')).toHaveLength(1);
    expect(summary.score).toEqual([match.goalsFor, match.goalsAgainst]);
    expect(steps.filter(s => !s.shootout).every(s => s.attempts)).toBe(true);
    const totals = savedCupMoments(row.cupRun!.moments, readCupRun(row)!, row.year, row.club, index)!;
    const attempts = steps.filter(s => s.label.includes('′'));
    expect(totals.shots[0] + totals.shots[1]).toBe(attempts.length);
    for (const [side, name] of [row.club, match.opponent].entries()) {
      const team = attempts.filter(s => s.detail === name);
      expect(team).toHaveLength(totals.shots[side]);
      expect(team.filter(s => /Goal|Shot saved/.test(s.label))).toHaveLength(totals.onTarget[side]);
      expect(team.filter(s => s.label.endsWith('Goal'))).toHaveLength(totals.goals[side]);
    }
  }
  expect(draw).not.toHaveBeenCalled();
});

it('reaches 1,200 recorded shootout results in order and stops on the deciding kick', () => {
  let finals = 0, short = 0, kicksTaken = 0;
  for (const w of [3, 4, 5]) for (const d of [1, 2]) for (const won of [false, true]) for (let i = 0; i < 100; i++) {
    const run = structuredClone(cupSeason.cupRun!);
    run.stages[3].won = won;
    const tally = won ? [w, w - d] : [w - d, w];
    Object.assign(run.final!, { for: i % 5, against: i % 5, pensFor: tally[0], pensAgainst: tally[1] });
    run.moments = recordCupMoments(run, 2027, 'Arsenal', 'test' + i, true);
    const proof = savedCupMoments(run.moments, run, 2027, 'Arsenal', 3)!;
    const { first, kicks } = proof.game.shootout!;
    const scores = [0, 0], left = [5, 5];
    const decided = () => scores[0] > scores[1] + left[1] || scores[1] > scores[0] + left[0];
    for (const [at, result] of [...kicks].entries()) {
      if (decided()) throw Error('A kick was taken after the decision');
      const turn = (first + at) % 2;
      left[turn]--;
      scores[turn] += Number(result);
      kicksTaken++;
    }
    expect(scores).toEqual(tally);
    expect(decided()).toBe(true);
    if (kicks.length < 10) short++;
    finals++;
    proof.game.shootout!.kicks += '1';
    expect(savedCupMoments(run.moments, run, 2027, 'Arsenal', 3)).toBeUndefined();
  }
  expect(finals).toBe(1200);
  expect(short).toBeGreaterThan(0);
  expect(kicksTaken).toBeLessThan(finals * 10);
});

it('plays recorded team moments, keeps penalties separate and falls back on stale or damaged records', () => {
  const row = structuredClone(cupSeason);
  const core = row.cupRun!;
  core.moments = recordCupMoments(core, row.year, row.club, 'cup-check', true);
  const recording = core.moments!;
  const before = JSON.stringify(row);
  const steps = domesticSteps(row, 3);
  expect(steps.find(s => s.label === '90 minutes')!.score).toEqual([1, 1]);
  expect(steps.find(s => s.label === 'After extra time')!.score).toEqual([1, 1]);
  expect(steps.at(-1)).toMatchObject({ score: [5, 4], shootout: true });
  open(row, 'domestic', 3);
  click('Replay cup tie');
  expect(status()).toHaveTextContent('Kickoff');
  click('Skip to end');
  expect(status()).toHaveTextContent('5-4');
  expect(status()).toHaveTextContent('Match ended 1-1');
  expect(JSON.stringify(row)).toBe(before);
  const final = recording.ties.at(-1)!;
  const ties = (changed: object) => [{ ...final, ...changed }];
  for (const changed of [{ v: 2 }, { club: 'Chelsea' }, { year: 2026 }, { cup: 'Wrong cup' },
    { ties: [final, final] }, { ties: ties({ shots: [[null, 0, 'goal']] }) }, { ties: ties({ extra: false }) },
    { ties: ties({ shots: final.shots.filter(s => s[2] !== 'goal') }) }, { ties: ties({ shootout: { first: 0, kicks: '00000' } }) }]) {
    const damaged = { ...row, cupRun: { ...core, moments: { ...recording, ...changed } } } as SeasonRecord;
    expect(domesticSteps(damaged, 3)).toEqual(domesticSteps(cupSeason, 3));
  }
  expect(domesticSteps(cupSeason, 1)).toEqual([]);
  expect(domesticSteps(row, 1)[0].label).toBe('Kickoff');
});

it('shows only attempts already played, including minute 45, 90, 105 and 120, then switches to kicks', () => {
  const row = structuredClone(cupSeason);
  const cup = row.cupRun!;
  cup.moments = recordCupMoments(cup, row.year, row.club, 'cup-check', true)!;
  cup.moments.ties.at(-1)!.shots = [
    [3, 1, 'wide'], [45, 0, 'block'], [46, 1, 'goal'], [90, 0, 'goal'],
    [105, 0, 'save'], [106, 1, 'block'], [120, 1, 'save'],
  ];
  const saved = JSON.stringify(row);
  const loaded = JSON.parse(saved) as SeasonRecord;
  const steps = domesticSteps(loaded, 3);
  const at = (label: string) => steps.find(s => s.label === label)?.attempts;
  expect(at('Kickoff')).toEqual({ shots: [0, 0], onTarget: [0, 0], saves: [0, 0], blocks: [0, 0] });
  expect(at('Half-time')).toEqual({ shots: [1, 1], onTarget: [0, 0], saves: [0, 0], blocks: [0, 1] });
  expect(at('90 minutes')).toEqual({ shots: [2, 2], onTarget: [1, 1], saves: [0, 0], blocks: [0, 1] });
  expect(at('Extra time · Half-time')).toEqual({ shots: [3, 2], onTarget: [2, 1], saves: [0, 1], blocks: [0, 1] });
  expect(at('After extra time')).toEqual({ shots: [3, 4], onTarget: [2, 2], saves: [1, 1], blocks: [1, 1] });
  expect(steps.filter(s => s.shootout).every(s => s.attempts === undefined)).toBe(true);
  open(loaded, 'domestic', 3);
  click('Replay cup tie');
  const stats = () => within(status()).getByLabelText('Match stats');
  expect(stats()).toHaveTextContent('Shots0-0');
  const end = steps.findIndex(step => step.label === 'After extra time');
  for (let i = 1; i <= end; i++) {
    click('Next moment');
    expect(stats()).toHaveTextContent('Shots' + steps[i].attempts!.shots.join('-'));
  }
  expect(status()).not.toHaveTextContent('Shots 3-4 · On target');
  expect(stats()).toHaveTextContent('Saves1-1');
  click('Next moment');
  expect(status()).toHaveTextContent('Penalties');
  expect(within(status()).queryByLabelText('Match stats')).toBeNull();
  click('Previous moment');
  expect(stats()).toHaveTextContent('Blocks1-1');
  click('Skip to end');
  click('Restart');
  expect(stats()).toHaveTextContent('Shots0-0');
  expect(JSON.stringify(loaded)).toBe(saved);
});

it('replays the fifth kick and every sudden death pair from a round-tripped final without writing or drawing', () => {
  const row = JSON.parse(JSON.stringify(shootout())) as SeasonRecord;
  const before = JSON.stringify(row);
  const draws = vi.spyOn(Math, 'random');
  const writes = vi.spyOn(Storage.prototype, 'setItem');
  const steps = clubSteps(row, 0);
  expect(steps.map(step => step.score)).toEqual([[1,1],[2,2],[3,3],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,9]]);
  expect(draws).not.toHaveBeenCalled();
  open(row, 'club', 0);
  click('Replay cup tie');
  expect(status()).toHaveTextContent('90 minutes');
  expect(status()).toHaveTextContent('1-1');
  click('Next moment');
  expect(status()).toHaveTextContent('After extra time');
  click('Next moment');
  expect(status()).toHaveTextContent('Before your fifth kick');
  expect(status()).not.toHaveTextContent('missed');
  click('Next moment');
  expect(status()).toHaveTextContent('You missed.');
  click('Next moment');
  expect(status()).toHaveTextContent('Sudden death · Round 1');
  click('Skip to end');
  expect(status()).toHaveTextContent('10-9');
  expect(status()).toHaveTextContent('Replay complete');
  click('Previous moment');
  expect(status()).toHaveTextContent('9-9');
  click('Skip to end');
  click('Restart');
  expect(status()).toHaveTextContent('1-1');
  click('Close cup replay');
  expect(document.querySelector('[data-centre-cup-score]')).toHaveTextContent('2-2');
  expect(JSON.stringify(row)).toBe(before);
  expect(writes).not.toHaveBeenCalled();
});

it('pauses and changes speed on a domestic final, without inventing individual kicks', () => {
  vi.useFakeTimers();
  open(cupSeason, 'domestic', 3);
  click('Replay cup tie');
  expect(status()).toHaveTextContent('Before penalties');
  click('Play');
  act(() => vi.advanceTimersByTime(2000));
  click('Pause');
  act(() => vi.advanceTimersByTime(7000));
  expect(status()).toHaveTextContent('1-1');
  click('2× speed');
  click('Play');
  act(() => vi.advanceTimersByTime(1700));
  expect(status()).toHaveTextContent('5-4');
  expect(status()).toHaveTextContent('shootout total');
  click('Restart');
  click('Play');
  click(/Previous game/);
  act(() => vi.advanceTimersByTime(4000));
  expect(screen.queryByRole('button', { name: 'Replay cup tie' })).toBeNull();
  expect(document.querySelector('[data-centre-cup-score]')).toHaveTextContent('1-0');
});

it('distinguishes legs, the aggregate and away goals and rejects a broken pairing', () => {
  expect(clubSteps(cupSeason, 0)).toEqual([]);
  expect(clubSteps(cupSeason, 1)).toEqual([
    { label: 'First leg', score: [2,1] }, { label: 'Second leg', score: [0,2], detail: '2-3 on aggregate' },
  ]);
  const run = structuredClone(clubCampaign);
  const row = { ...cupSeason, clubCupRun: run };
  Object.assign(run.matches[1], { goalsAgainst: 1, aggAgainst: 2, decidedBy: 'awayGoals' });
  expect(clubSteps(row, 1)).toEqual([]);
  // The same 2-2 tie was settled on away goals in 2020, before the rule changed.
  row.year = run.seasonYear = 2020;
  expect(clubSteps(row, 1).at(-1)?.detail).toBe('0-1 on away goals');
  run.matches[0].opponent = 'Different club';
  expect(clubSteps(row, 1)).toEqual([]);
});

it('checks the season rule before extra time and handles the reversed second leg', () => {
  const run = structuredClone(clubCampaign);
  const row = { ...cupSeason, clubCupRun: run, year: 2020 };
  run.seasonYear = row.year;
  run.matches[0].home = false;
  Object.assign(run.matches[1], { home: true, goalsAgainst: 1, aggAgainst: 2, decidedBy: 'awayGoals', won: true });
  expect(clubSteps(row, 1).at(-1)?.detail).toBe('2-1 on away goals');
  Object.assign(run.matches[1], { decidedBy: 'extraTime', goalsFor: 1, aggFor: 3, afterExtraTime: true, etFor: 1, etAgainst: 0 });
  expect(clubSteps(row, 1)).toEqual([]);
  row.year = run.seasonYear = 2021;
  expect(clubSteps(row, 1).at(-1)?.detail).toBe('3-2 on aggregate');
  run.matches[1].decidedBy = 'aggregate';
  expect(clubSteps(row, 1)).toEqual([]);
});

it('replays a Club World Cup shootout from both clubs, including sudden death and name variants', () => {
  const first = clubWorldCup2025Campaign('Chelsea', 'test-23', () => 3, null, 0, true)!;
  const tie = first.matches.find(m => m.penalties)!;
  const winner = tie.home === 'Chelsea' ? 0 : 1;
  for (const club of [tie.home, tie.away]) {
    const cup = clubWorldCup2025Campaign(club, 'test-23', () => 3, null, 0, true)!;
    const index = cup.matches.findIndex(m => m.stage === tie.stage);
    const game = cup.matches[index];
    expect(game.shootout).toEqual(tie.shootout);
    game.shootout = { first: winner, kicks: '111111111110' };
    const row = { ...cupSeason, year: 2024, club: club.toLowerCase(), clubWorldCup: cup };
    const comp = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'club-world-cup')!;
    const steps = savedCupSteps(competitionCareer, row, comp, index);
    expect(steps).toHaveLength(15);
    expect(steps[2].score).toEqual(club === 'Chelsea' ? [1, 0] : [0, 1]);
    expect(steps[11].score).toEqual([5, 5]);
    expect(steps[11].detail).not.toContain('Sudden death');
    expect(steps[12].detail).toContain('Chelsea · Sudden death');
    expect(steps[13].label).toBe('Kick 12 · Missed');
    expect(steps[14]).toMatchObject({ shootout: true, score: club === 'Chelsea' ? [6, 5] : [5, 6] });
    expect(comp.matches[index].note).toContain('Chelsea won 6-5 on penalties.');
    expect(comp.matches[index].goalsFor).toBe(game.homeGoals + game.extraTime!.homeGoals);
  }
});

it('keeps a valid Club World Cup result when the kick log is incomplete, excessive or contradicts the winner', () => {
  const cup = clubWorldCup2025Campaign('Chelsea', 'test-23', () => 3, null, 0, true)!;
  const index = cup.matches.findIndex(m => m.penalties);
  const game = cup.matches[index];
  const first = game.home === 'Chelsea' ? 0 : 1;
  const row = { ...cupSeason, year: 2024, club: 'Chelsea', clubWorldCup: cup };
  const get = () => {
    const competition = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'club-world-cup')!;
    return { steps: savedCupSteps(competitionCareer, row, competition, index), note: competition.matches[index].note };
  };
  game.shootout = { first, kicks: '101010' };
  expect(get().steps.at(-1)).toMatchObject({ shootout: true, score: [3, 0] });
  for (const record of [null, { first: 2, kicks: '101010' }, { first, kicks: 101010 },
    ...['', '10101', '1010101', '010101', '10101X', '1'.repeat(61) + '0'].map(kicks => ({ first, kicks }))]) {
    Object.assign(game, { shootout: record });
    const { steps, note } = get();
    expect(steps).toHaveLength(3);
    expect(steps.some(step => step.shootout)).toBe(false);
    expect(steps[2].detail).toBe('Chelsea won on penalties. The kick details are unavailable.');
    expect(steps[2].score).toEqual(steps[1].score);
    expect(note).toContain('Chelsea won on penalties.');
  }
});

it('keeps a World Cup winner without adding an unrecorded shootout score', () => {
  const cup = clubWorldCup2025Campaign('Chelsea', 'test-23', () => 3, null, 0)!;
  const row = { ...cupSeason, year: 2024, club: 'Chelsea', clubWorldCup: cup };
  const competition = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'club-world-cup')!;
  const steps = savedCupSteps(competitionCareer, row, competition, cup.matches.findIndex(m => m.penalties));
  expect(steps.map(s => s.label)).toEqual(['90 minutes', 'After extra time', 'Penalty result']);
  expect(steps.every(step => step.attempts === undefined)).toBe(true);
  expect(steps.at(-1)?.detail).toContain('Chelsea won on penalties');
  expect(steps.at(-1)?.shootout).toBeUndefined();
});

it('refuses a false kick, a false title, excess extra-time goals and a conflicting aggregate', () => {
  const row = shootout();
  const game = row.clubCupRun!.matches[0];
  expect(clubSteps({ ...row, championsLeague: false }, 0)).toEqual([]);
  game.aggFor = 0;
  expect(clubSteps(row, 0)).toEqual([]);
  game.aggFor = 2;
  game.etAgainst = 3;
  expect(clubSteps(row, 0)).toEqual([]);
  game.etAgainst = 1;
  row.clubCupRun!.finalKick!.scored = true;
  expect(clubSteps(row, 0)).toEqual([]);
  open(row, 'club', 0);
  expect(screen.queryByRole('button', { name: 'Replay cup tie' })).toBeNull();
  expect(document.querySelector('[data-centre-cup-score]')).toHaveTextContent('2-2');
});
