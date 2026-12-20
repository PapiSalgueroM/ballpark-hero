import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BallonVoteHistory, BallonVoteReview } from '@/components/soccer-career/BallonVoteReview';
import { readBallonVote } from '@/lib/soccerBallonHistory';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import {
  applyBdorSpeech, dismissBallonDor, FALLBACK_CLUBS, giveBdorSpeech, initCareer, repairCareer,
  type BallonDorResult, type CareerState, type SeasonRecord,
} from '@/lib/soccerCareerEngine';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function ceremony(year = 2027, rank: number | null = 4): CareerState {
  const stats = { pace: 87, shooting: 92, passing: 86, dribbling: 93, defending: 74, physical: 90, reflexes: 65 };
  const career = initCareer('Alex Bailey', 'England', 'ST', '2020s', stats, 88, 2021, FALLBACK_CLUBS, null, 96);
  const goals = rank === 1 ? 60 : rank === 4 ? 44 : 14;
  const night: BallonDorResult = {
    year, playerRank: rank, playerNominated: rank !== null && rank <= 10, playerPoints: goals + 6,
    vote: { competitive: true, eligible: true, goals, assists: 12, rolePoints: 0, trophies: [] },
    nominees: [61, 59, 53, 50, 48, 47, 43, 42, 39, 38].map((points, i) => {
      const isPlayer = i === (rank ?? 0) - 1;
      const trophies = i === 0 && !isPlayer ? ['UCL', 'League'] : [];
      return {
        name: isPlayer ? career.playerName : 'Finalist ' + (i + 1), nationality: isPlayer ? 'England' : 'Spain',
        position: 'ST', club: isPlayer ? 'Liverpool' : 'Harbour Town', isPlayer,
        goals: isPlayer ? goals : points - (trophies.length ? 27 : 0), assists: isPlayer ? 12 : 0,
        rolePoints: 0, points: isPlayer ? goals + 6 : points, trophies, generatedId: i,
      };
    }),
  };
  const season: SeasonRecord = {
    year, age: 26, type: 'playing', club: 'Liverpool', clubCountry: 'England', clubTier: 1, goals, assists: 12,
    apps: 42, cleanSheets: 0, yellowCards: 3, redCards: 0, rating: 8.8, injury: null, injuryWeeks: 0,
    injurySevere: false, leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false,
    ballonDor: rank === 1, ballonDorRank: rank, intApps: 0, intGoals: 0, intAssists: 0, intRating: 0,
    tournament: null, tournamentResult: null,
  };
  return { ...career, age: 26, currentClub: season.club, phase: 'ballon_dor', pendingBallonDor: night, seasons: [season] };
}

const finish = (career: CareerState) => dismissBallonDor(career, FALLBACK_CLUBS);
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Ballon d’Or history' }));

describe('Ballon d’Or history', () => {
  it('records a fourth-place result only after Continue and compares the selected rival including half points', () => {
    const queued = ceremony();
    const original = JSON.stringify(queued);
    const view = render(<BallonVoteHistory career={queued} />);
    expect(view.container).toBeEmptyDOMElement();
    const state = finish(queued);
    expect(JSON.stringify(queued)).toBe(original);
    expect(state.pendingBallonDor).toBeNull();
    const vote = readBallonVote(state.seasons[0])!;
    expect(vote.nominees[0]).not.toHaveProperty('generatedId');
    expect(vote.nominees[0].trophies).not.toBe(queued.pendingBallonDor!.nominees[0].trophies);
    view.rerender(<BallonVoteHistory career={state} />);
    open();
    expect(screen.getByText('2027 winner · Finalist 1')).toBeVisible();
    expect(screen.getByText('Your finish · #4 · Competitive')).toBeVisible();
    expect(screen.getByText('11 points behind')).toBeVisible();
    expect(screen.getByText('Performance +16 · Honours -27')).toBeVisible();
    const rivals = screen.getByRole('combobox', { name: 'Compare your season with' });
    expect(within(rivals).getAllByRole('option')).toHaveLength(9);
    fireEvent.change(rivals, { target: { value: '8' } });
    expect(screen.getByText('12 points ahead')).toBeVisible();
    expect(screen.getByText('#10 Finalist 10 · Harbour Town')).toBeVisible();
    open();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it.each([0, 1] as const)('preserves a packed career and resets comparisons when changing season, version %i', version => {
    const career = finish(ceremony(2027));
    const past = Array.from({ length: 30 }, (_, i) => finish(ceremony(1997 + i, 11)).seasons[0]);
    career.seasons = [...past, ...career.seasons];
    const raw = serializeSoccerCareerSave(career, version);
    expect(raw).toContain('lz-string-utf16');
    const loaded = repairCareer(parseSoccerCareerSave(raw) as CareerState);
    expect(loaded.seasons.map(readBallonVote)).toEqual(career.seasons.map(readBallonVote));
    render(<BallonVoteHistory career={loaded} />);
    open();
    const seasons = screen.getByRole('combobox', { name: 'Award season' });
    expect(seasons).toHaveValue('2027');
    fireEvent.change(screen.getByLabelText('Compare your season with'), { target: { value: '3' } });
    fireEvent.change(seasons, { target: { value: '2002' } });
    expect(screen.getByText('18 behind the shortlist')).toBeVisible();
    expect(screen.getByLabelText('Compare your season with')).toHaveValue('0');
    expect(within(screen.getByLabelText('Compare your season with')).getAllByRole('option')).toHaveLength(10);
  });

  it('retains one result from either speech path without reapplying speech effects', () => {
    const queued = ceremony(2026, 1);
    const spoken = giveBdorSpeech(queued, 'tears');
    expect(spoken.pendingBallonDor!.speech).toBeDefined();
    expect(readBallonVote(spoken.seasons[0])).toBeNull();
    const closed = finish(spoken);
    const quick = applyBdorSpeech(ceremony(2026, 1), 'tears', FALLBACK_CLUBS);
    expect(readBallonVote(closed.seasons[0])).toMatchObject({ playerRank: 1 });
    expect(readBallonVote(closed.seasons[0])).not.toHaveProperty('speech');
    expect(closed.seasons[0].ballonVote).toEqual(quick.seasons[0].ballonVote);
    expect(closed.popularity).toBe(spoken.popularity);
  });

  it('skips stale, non-ceremony and pre-breakdown votes and keeps their rank', () => {
    const old = ceremony();
    old.pendingBallonDor!.year--;
    expect(readBallonVote(finish(old).seasons[0])).toBeNull();
    expect(readBallonVote(finish({ ...ceremony(), phase: 'season_summary' }).seasons[0])).toBeNull();
    const basic = ceremony();
    delete basic.pendingBallonDor!.vote;
    const state = finish(basic);
    render(<BallonVoteHistory career={state} />);
    open();
    expect(screen.getByText(/2027 · #4. This save has no detailed ballot/)).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('keeps a damaged optional archive from breaking an otherwise playable save or disclosing a queued result', () => {
    const state = finish(ceremony());
    const row = state.seasons[0];
    const view = render(<BallonVoteHistory career={{ ...state, pendingBallonDor: ceremony().pendingBallonDor }} />);
    expect(view.container).toBeEmptyDOMElement();
    const bad = row.ballonVote!;
    bad.nominees[3].points = 55;
    expect(readBallonVote(row)).toBeNull();
    Reflect.set(bad.nominees[0], 'club', {});
    const loaded = repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(state, 1)) as CareerState);
    view.rerender(<BallonVoteHistory career={loaded} />);
    open();
    expect(screen.getByText(/no detailed ballot/)).toBeVisible();
  });

  it('compares a tie, an ineligible season and an explicit Standard bonus without awarding each twice', () => {
    const night = ceremony().pendingBallonDor!;
    night.nominees[2].points = 50;
    night.nominees[2].goals = 50;
    const view = render(<BallonVoteReview night={night} expanded />);
    fireEvent.change(screen.getByLabelText('Compare your season with'), { target: { value: '2' } });
    expect(screen.getByText(/On equal scores/)).toBeVisible();
    const winner = ceremony(2028, 1).pendingBallonDor!;
    winner.vote!.competitive = false;
    winner.vote!.goals = winner.nominees[0].goals = 50;
    winner.playerPoints = 56;
    winner.nominees[0].protection = 'dominant';
    winner.nominees[0].points = 59.5;
    view.rerender(<BallonVoteReview key="winner" night={winner} expanded />);
    expect(screen.getByText('0.5 points ahead')).toBeVisible();
    expect(screen.getByText('Performance -3 · Honours 0 · Standard bonus +3.5')).toBeVisible();
    const missed = ceremony(2029, null);
    missed.pendingBallonDor!.playerPoints = 0;
    missed.pendingBallonDor!.vote!.eligible = false;
    missed.pendingBallonDor!.vote!.noAppearances = true;
    view.rerender(<BallonVoteHistory career={finish(missed)} />);
    open();
    expect(screen.getByText(/first-team appearance/)).toBeVisible();
    expect(screen.queryByText(/points behind/)).toBeNull();
  });
});
