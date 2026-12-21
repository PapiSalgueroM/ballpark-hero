import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BallonVoteReview } from '@/components/soccer-career/BallonVoteReview';
import { SeasonAmbitionResult, SeasonAmbitionTile } from '@/components/soccer-career/SeasonAmbitionTile';
import { ballotComparison, ballotSummary, scoringGap } from '@/lib/soccerBallotComparison';
import { ambitionForNextSeason, ballotAmbition, pickCareerAmbition, settleCareerAmbition } from '@/lib/soccerCareerAmbitions';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { acceptLoan, acceptOffer, advanceProSeason, dismissBallonDor, dismissNewspaper, dismissSummary, FALLBACK_CLUBS,
  initCareer, nextSeasonYear, repairCareer, type CareerState } from '@/lib/soccerCareerEngine';

afterEach(() => { cleanup(); vi.restoreAllMocks(); history.replaceState(null, '', '/'); });

function seeded<T>(seed: number, work: () => T) {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296));
  try { return { value: work(), draws: random.mock.calls.length }; } finally { random.mockRestore(); }
}
function fourthPlace() {
  return seeded(361, () => {
    const skills = { pace: 93, shooting: 93, passing: 93, dribbling: 93, defending: 93, physical: 93, reflexes: 93 };
    const start = initCareer('Private test', 'England', 'ST', '2020s', skills, 93, 2026, FALLBACK_CLUBS, null, 99);
    const club = FALLBACK_CLUBS.find(team => team.name === 'Liverpool')!;
    const signed = acceptOffer(start, { club, contractYears: 5, wage: 300000, transferFee: 0 });
    const end = advanceProSeason({ ...signed, phase: 'playing', age: 26, rival: null, competitiveAwards: true }, FALLBACK_CLUBS);
    return dismissSummary(end.phase === 'newspaper' ? dismissNewspaper(end) : end, FALLBACK_CLUBS);
  }).value;
}
function preseason(): CareerState {
  return { ...dismissBallonDor(fourthPlace(), FALLBACK_CLUBS), phase: 'playing' };
}
function reload(state: CareerState) {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(state, 1)) as CareerState);
}

it('calculates a strict lead, preserves the saved result and resets the projection when the rival changes', () => {
  const night = fourthPlace().pendingBallonDor!;
  expect(night.playerRank).toBe(4);
  const before = JSON.stringify(night);
  render(<BallonVoteReview night={night} expanded />);
  fireEvent.click(screen.getByText(/What would it take/));
  fireEvent.change(screen.getByLabelText('Extra goals'), { target: { value: '11' } });
  expect(screen.getByText(/Tied\. The listed rival/)).toBeVisible();
  fireEvent.click(screen.getByText('Try +12 goals'));
  expect(screen.getByText('62 vs 61')).toBeVisible();
  fireEvent.click(screen.getByText('Try +23 assists'));
  expect(screen.getByText('61.5 vs 61')).toBeVisible();
  expect(screen.getByLabelText('Extra goals')).toHaveValue('0');
  fireEvent.click(screen.getByText('Reset projection'));
  expect(screen.getByText('50 vs 61')).toBeVisible();
  fireEvent.click(screen.getByText('Try +12 goals'));
  fireEvent.change(screen.getByLabelText('Compare your season with'), { target: { value: '1' } });
  fireEvent.click(screen.getByText(/What would it take/));
  expect(screen.getByLabelText('Extra goals')).toHaveValue('0');
  expect(JSON.stringify(night)).toBe(before);
});

it('uses the stronger component once even for a goalkeeper near a half-point threshold', () => {
  const keeper = { goals: 0, assists: 1, trophies: ['League'], points: 54, rolePoints: 45 };
  expect(scoringGap(keeper, 53.5)).toEqual({ goals: 0, assists: 0 });
  expect(scoringGap(keeper, 54)).toEqual({ goals: 45, assists: 90 });
  expect(scoringGap(keeper, 54.5)).toEqual({ goals: 46, assists: 91 });
});

it('includes only the selected saved scores on request and checks untrusted reports before describing them', () => {
  history.replaceState(null, '', '/soccer-career');
  const night = fourthPlace().pendingBallonDor!;
  const ballot = ballotComparison(night, 1)!;
  expect(ballotComparison(night, 4)).toBeNull();
  expect(ballotComparison(night, 15)).toBeNull();
  const context = buildReportContext({ ballot });
  const serialized = JSON.stringify(context);
  for (const person of night.nominees) {
    expect(serialized).not.toContain(person.name);
    expect(serialized).not.toContain(person.club);
  }
  expect(context.contextTruncated).toBe(false);
  expect(gameScreenSummary('soccer-career', context)?.details).toContain('Player #4');
  expect(gameScreenSummary('site', context)?.details).toContain('34 performance + 27 honours = 61');
  expect(gameScreenSummary('club-manager', context)).toBeNull();
  expect(buildReportContext({ ballot }, 'game-report-button', false)).not.toHaveProperty('ballot');
  expect(buildReportContext({ ballot }, 'footer-report-button', true, 'club-manager')).not.toHaveProperty('ballot');
  for (const bad of [{ year: '2027' }, { rank: 1 }, { rank: 0 }, { against: 11 }, { competitive: 'yes' },
    { you: { ...ballot.you, points: 72 } }, { rival: { ...ballot.rival, trophies: ['private'] } },
    { rival: { ...ballot.rival, points: -1 } }, { rival: { ...ballot.rival, goals: NaN } }]) {
    expect(ballotSummary({ ...ballot, ...bad })).toBeNull();
  }
});

it('offers a podium target only after the vote closes, replaces the old goal and reloads or clears it', () => {
  const pending = fourthPlace();
  expect(ballotAmbition({ ...pending, phase: 'playing' })).toBeNull();
  let state = pickCareerAmbition(preseason(), 'goals');
  const before = JSON.stringify(state);
  const target = pending.pendingBallonDor!.nominees[2].points + 0.5;
  const onCareer = (change: (prev: CareerState) => CareerState) => { state = change(state); };
  const view = render(<SeasonAmbitionTile career={state} onCareer={onCareer} />);
  fireEvent.click(screen.getByRole('button', { name: /Season target/ }));
  fireEvent.click(screen.getByText('Pin award target'));
  expect(state.seasonAmbition).toMatchObject({ stat: 'ballot', target, rewardStat: 'shooting', year: nextSeasonYear(state) });
  expect(pickCareerAmbition(state, 'ballot')).toBe(state);
  expect(ambitionForNextSeason(reload(state))).toEqual(state.seasonAmbition);
  view.rerender(<SeasonAmbitionTile career={state} onCareer={onCareer} />);
  fireEvent.click(screen.getByRole('button', { name: /Season target/ }));
  fireEvent.click(screen.getByText('Clear this target'));
  expect(state.seasonAmbition).toBeUndefined();
  expect(JSON.stringify(pickCareerAmbition(state, 'goals'))).toBe(before);
  expect(ballotAmbition({ ...state, ballonArchive: ['broken'] })).toBeNull();
});

it('switches to the winning score after a podium and chooses position-specific training', () => {
  const pending = fourthPlace();
  const night = pending.pendingBallonDor!;
  night.vote!.goals += 13;
  night.playerPoints += 13;
  const candidate = night.nominees.splice(3, 1)[0];
  candidate.goals += 13;
  candidate.points += 13;
  night.nominees.unshift(candidate);
  night.playerRank = 1;
  const row = pending.seasons.at(-1)!;
  row.ballonDor = true;
  row.ballonDorRank = 1;
  const state = dismissBallonDor(pending, FALLBACK_CLUBS);
  for (const [position, rewardStat] of [['GK','reflexes'], ['CB','defending'], ['CDM','passing'], ['ST','shooting']] as const) {
    expect(ballotAmbition({ ...state, phase: 'playing', position })).toMatchObject({ place: 1, option: { target: 63.5, rewardStat } });
  }
});

it('explains the reason for an interruption on archived and live season results', () => {
  const row = preseason().seasons.at(-1)!;
  const ambition = { label: 'Earn a 7.2 club season rating over 10+ appearances', target: 7.2,
    actual: 8, outcome: 'interrupted' as const };
  for (const [season, reason] of [
    [{ ...row, injurySevere: true }, 'serious injury'],
    [{ ...row, club: 'BANNED (PED)' }, 'suspension'],
    [{ ...row, club: 'CONVICTED' }, 'conviction'],
    [{ ...row, apps: 0 }, 'at least one club appearance'],
    [{ ...row, apps: 1 }, '1 club appearance. A rating target requires 10'],
  ] as const) {
    const view = render(<SeasonAmbitionResult season={{ ...season, ambition }} archived />);
    expect(view.container).toHaveTextContent(reason);
    expect(view.container).toHaveTextContent('No training point was awarded');
    view.unmount();
  }
});

it('does not pay a Standard placement bonus, mismatched goals, stale votes or interrupted seasons', () => {
  const base = pickCareerAmbition(preseason(), 'ballot');
  const held = base.seasonAmbition!;
  const target = held.target;
  for (const kind of ['earned', 'bonus', 'other year', 'no score', 'injured', 'altered target', 'mismatched goals']) {
    const state = structuredClone(base);
    const row = { ...state.seasons.at(-1)!, year: held.year, injurySevere: kind === 'injured', club: held.club };
    const raw = kind === 'bonus' ? target - 0.5 : target;
    const night = fourthPlace().pendingBallonDor!;
    night.year = kind === 'other year' ? held.year - 10 : held.year;
    night.playerPoints = raw;
    night.vote = { competitive: false, eligible: true, goals: Math.floor(raw), assists: 2 * (raw % 1), trophies: [], rolePoints: 0 };
    if (kind === 'mismatched goals') night.vote.goals++;
    night.nominees[3].points = target + 20;
    night.nominees[3].protection = 'podium';
    state.pendingBallonDor = kind === 'no score' ? null : night;
    if (kind === 'altered target') state.seasonAmbition!.target = 1;
    state.statBoostNextSeason = { shooting: 2 };
    settleCareerAmbition(state, row);
    settleCareerAmbition(state, row);
    expect(state.statBoostNextSeason.shooting).toBe(kind === 'earned' ? 3 : 2);
    if (kind === 'altered target') expect(row.ambition).toBeUndefined();
    else expect(row.ambition?.outcome).toBe(kind === 'earned' ? 'achieved' : kind === 'bonus' ? 'missed' : 'interrupted');
    if (kind === 'no score') {
      render(<SeasonAmbitionResult season={row} />);
      expect(screen.getByText(/No eligible score/)).toBeVisible();
      expect(screen.queryByText(/Finished on 0/)).toBeNull();
    }
  }
  const club = FALLBACK_CLUBS.find(team => team.name === 'Chelsea')!;
  const offer = { club, wage: 180000, contractYears: 1, transferFee: 0 };
  expect(acceptOffer(base, offer).seasonAmbition).toBeUndefined();
  expect(acceptLoan(base, { ...offer, isLoan: true }).seasonAmbition).toBeUndefined();
});

it('matches actual paired seasons and draw counts, pays the earned reward once and saves the result', () => {
  const state = preseason();
  const pinned = reload(pickCareerAmbition(state, 'ballot'));
  const neutral = pickCareerAmbition(pinned, null);
  const outcomes = new Set();
  for (let i = 0; i < 24; i++) {
    const simulate = (career: CareerState) => seeded(531 + i * 107, () => advanceProSeason(structuredClone(career), FALLBACK_CLUBS));
    const after = simulate(pinned);
    const baseline = simulate(neutral);
    expect(after.draws).toBe(baseline.draws);
    expect(after.value.pendingBallonDor).toEqual(baseline.value.pendingBallonDor);
    const result = after.value.seasons.at(-1)!.ambition!;
    expect(result).toBeDefined();
    expect(after.value.seasonAmbition).toBeUndefined();
    expect(reload(after.value).seasons.at(-1)!.ambition).toEqual(result);
    const boost = baseline.value.statBoostNextSeason.shooting ?? 0;
    expect(after.value.statBoostNextSeason.shooting ?? 0).toBe(boost + Number(result.outcome === 'achieved'));
    if (result.outcome === 'interrupted') continue;
    expect(result.actual).toBe(baseline.value.pendingBallonDor!.playerPoints);
    expect(result.outcome).toBe(result.actual >= result.target ? 'achieved' : 'missed');
    outcomes.add(result.outcome);
  }
  expect(outcomes).toEqual(new Set(['achieved', 'missed']));
}, 90000);
