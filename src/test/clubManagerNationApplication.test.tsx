import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import ClubManagerCareerPanel from '@/components/club-manager/ClubManagerCareerPanel';
import { useClubManager } from '@/hooks/useClubManager';
import {
  applyForNationJob, leaveNationJob, nationApplicationFor, nationOfferFor, startCareer, takeNationJob,
  type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { retireCareer } from '@/lib/clubManagerRetire';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { setStartOption } from '@/lib/clubManagerStart';

function experienced(): CareerState {
  const start = startCareer('Arsenal', undefined, undefined, {
    name: 'Chen Alder', nationality: 'Ghana', background: 'exPlayer', style: 'balanced',
  });
  return {
    ...start,
    season: 4,
    history: [1, 2, 3].map(season => ({ season, club: 'Arsenal', position: 3, points: 71, trophies: [] })),
    careerStats: { ...start.careerStats, played: 135, wins: 90, draws: 20, losses: 25 },
  };
}

afterEach(() => { cleanup(); localStorage.clear(); });

it('requires completed seasons and standing while retaining invitations and the existing option', () => {
  const career = experienced();
  expect(nationApplicationFor(career)).toMatchObject({ nation: 'Ghana', completedSeasons: 3, standing: 55, eligible: true });
  expect(nationOfferFor(career)).toBeNull();
  expect(applyForNationJob({ ...career, season: 3 })).toBeNull();
  expect(applyForNationJob({ ...career, careerStats: { ...career.careerStats, wins: 89 } })).toBeNull();
  expect(applyForNationJob({ ...career, eraId: 'era2010' })).toBeNull();
  expect(applyForNationJob({ ...career, sacked: true })).toBeNull();
  const retired = retireCareer(career);
  expect(retired?.retired).toBeDefined();
  expect(applyForNationJob(retired!)).toBeNull();
  expect(applyForNationJob(setStartOption(career, 'nationJobs', false)!)).toBeNull();

  const winner = { ...career, trophies: [1, 2].map(season => ({ season, name: 'League', emoji: '🏆' })) };
  expect(nationOfferFor(winner)).toEqual({
    nation: 'Ghana', blurb: 'Ghana want you to coach their tournament campaigns alongside your job at Arsenal.',
  });
  expect(applyForNationJob(winner)).toBeNull();
  expect(takeNationJob(winner).nationJob?.nation).toBe('Ghana');
  expect(nationApplicationFor(takeNationJob(winner))).toBeNull();
});

it('binds an application to the existing federation and one season', () => {
  const career = experienced();
  const submitted = applyForNationJob({ ...career, manager: undefined })!;
  expect(submitted.nationJob).toBeUndefined();
  expect(nationOfferFor(submitted)).toMatchObject({ nation: 'England', source: 'application' });
  expect(applyForNationJob(submitted)).toBeNull();
  expect(nationOfferFor({ ...submitted, manager: career.manager })).toBeNull();
  expect(nationOfferFor({ ...submitted, season: submitted.season + 1 })).toBeNull();
  expect(nationOfferFor(setStartOption(submitted, 'nationJobs', false)!)).toBeNull();
  const belowStanding = { ...submitted, careerStats: { ...submitted.careerStats, wins: 89 } };
  expect(takeNationJob(belowStanding)).toBe(belowStanding);
  const accepted = takeNationJob(submitted);
  expect(accepted).toMatchObject({ clubName: 'Arsenal', nationJob: { nation: 'England', since: 4, played: 0, won: 0 } });
  expect(applyForNationJob(leaveNationJob(accepted))).toBeNull();
  expect(applyForNationJob({ ...leaveNationJob(accepted), season: accepted.season + 1 })).not.toBeNull();
});

it('keeps a pending national application through a midseason club move', () => {
  const submitted = applyForNationJob(experienced())!;
  const joined = joinClubNow({ ...submitted, jobHunt: {
    ...emptyJobHunt(submitted.season),
    open: { club: 'Manchester City', league: 'Premier League', tier: 1, season: submitted.season,
      week: submitted.week, matchesLeft: 0, roll: 0.1, status: 'accepted' },
  } })!;
  expect(joined.clubName).toBe('Manchester City');
  expect(joined.nationApplication).toEqual(submitted.nationApplication);
  expect(nationOfferFor(joined)).toMatchObject({ nation: 'Ghana', source: 'application' });
});

function Manager() {
  const g = useClubManager();
  if (g.phase === 'resume') return <button onClick={g.resume}>Resume Career</button>;
  if (g.phase !== 'hub' || !g.career) return null;
  return <ClubManagerCareerPanel c={g.career} g={g} nationOffer={nationOfferFor(g.career)} />;
}

it('opens the application offer in Manager and keeps it through reload before accepting', async () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(experienced()));
  const first = render(<Manager />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resume Career' }));
  const form = await screen.findByRole('region', { name: 'National team applications' });
  expect(form).toHaveTextContent('3 completed club seasons and 55 standing');
  fireEvent.click(screen.getByRole('button', { name: 'Apply for the Ghana job' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Ghana accepted your application.');
  expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toMatchObject({ nationApplication: { nation: 'Ghana', season: 4, status: 'offered' } });
  expect(JSON.parse(localStorage.getItem(SAVE_KEY)!).nationJob).toBeUndefined();
  first.unmount();

  render(<Manager />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resume Career' }));
  fireEvent.click(await screen.findByRole('button', { name: '🌐 Take the Ghana job as well' }));
  expect(await screen.findByText('🌐 Ghana manager')).toBeVisible();
  await waitFor(() => expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toMatchObject({
    clubName: 'Arsenal', nationJob: { nation: 'Ghana', since: 4 }, nationApplication: { status: 'accepted' },
  }));
});
