import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ClubManagerContents } from '@/pages/ClubManager';
import {
  finishSeason, loadCareer, registerLeagueOverrides, SAVE_KEY, startCareer, startNextSeason, type CareerState,
} from '@/lib/clubManager';
import { actOnOffseasonFriendly, friendlyOpponentLeagues, OFFSEASON_INVITATION_LIMIT, offseasonFriendliesOf } from '@/lib/clubManagerFriendlies';
import { retireCareer } from '@/lib/clubManagerRetire';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  registerLeagueOverrides(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function completedSeason(): CareerState {
  const opening = startCareer('OB');
  const end = finishSeason({ ...opening, week: opening.calendar.length }).state;
  return { ...end, worldSeed: 123, jobHunt: undefined,
    squad: end.squad.map(player => ({ ...player, contractYears: 3 })) };
}

function candidate(career: CareerState, status: 'accepted' | 'declined') {
  for (const league of friendlyOpponentLeagues(career)) {
    for (const club of league.clubs) {
      const invited = actOnOffseasonFriendly(career, { type: 'invite', club });
      if (invited?.offseasonFriendlies?.invitations[0]?.status === status) return { club, league: league.id };
    }
  }
  throw new Error(`No ${status} invitation in fixture`);
}

function seasonBytes(career: CareerState) {
  const { offseasonFriendlies: _friendlies, ...season } = career;
  return JSON.stringify(season);
}

it('limits invitations to eligible clubs during the offseason and stores only exhibition state', () => {
  const career = completedSeason();
  const { club } = candidate(career, 'accepted');
  const declined = candidate(career, 'declined');
  const random = vi.spyOn(Math, 'random');
  const invite = { type: 'invite', club } as const;
  expect(actOnOffseasonFriendly(retireCareer(career)!, invite)).toBeNull();
  expect(actOnOffseasonFriendly({ ...career, pendingSummary: null }, invite)).toBeNull();
  expect(actOnOffseasonFriendly({ ...career, week: 0 }, invite)).toBeNull();
  expect(actOnOffseasonFriendly(career, { type: 'invite', club: career.leagueClubs.find(team => team !== career.clubName)! })).toBeNull();
  expect(actOnOffseasonFriendly(career, { type: 'invite', club: career.clubName })).toBeNull();
  expect(actOnOffseasonFriendly(career, { type: 'invite', club: 'invented unattached club' })).toBeNull();
  expect(actOnOffseasonFriendly(career, { type: 'play', club, mentality: 'balanced' })).toBeNull();

  const invited = actOnOffseasonFriendly(career, invite)!;
  expect(actOnOffseasonFriendly(invited, invite)).toBeNull();
  const declinedCareer = actOnOffseasonFriendly(invited, { type: 'invite', club: declined.club })!;
  expect(offseasonFriendliesOf(declinedCareer)?.invitations[1]).toMatchObject({ status: 'declined', club: declined.club });
  expect(actOnOffseasonFriendly(declinedCareer, { type: 'play', club: declined.club, mentality: 'balanced' })).toBeNull();

  const played = actOnOffseasonFriendly(declinedCareer, { type: 'play', club, mentality: 'attacking' })!;
  expect(offseasonFriendliesOf(played)?.invitations[0]).toMatchObject({ status: 'played', club, homeGoals: expect.any(Number), awayGoals: expect.any(Number) });
  expect(actOnOffseasonFriendly(played, { type: 'play', club, mentality: 'attacking' })).toBeNull();
  expect(actOnOffseasonFriendly(declinedCareer, { type: 'play', club, mentality: 'attacking' })).toEqual(played);
  expect(seasonBytes(played)).toBe(seasonBytes(career));
  expect(random).not.toHaveBeenCalled();
  random.mockRestore();

  const others = friendlyOpponentLeagues(career).flatMap(league => league.clubs).filter(team => team !== club && team !== declined.club);
  const full = others.slice(0, OFFSEASON_INVITATION_LIMIT - 2)
    .reduce((state, team) => actOnOffseasonFriendly(state, { type: 'invite', club: team })!, played);
  expect(full.offseasonFriendlies?.invitations).toHaveLength(OFFSEASON_INVITATION_LIMIT);
  expect(actOnOffseasonFriendly(full, { type: 'invite', club: others[OFFSEASON_INVITATION_LIMIT] })).toBeNull();

  const next = startNextSeason(played);
  expect(next.pendingSummary).toBeNull();
  expect(next.season).toBe(career.season + 1);
  expect(next.week).toBe(0);
  expect(next.offseasonFriendlies).toEqual(played.offseasonFriendlies);
  expect(next.resultLog).toEqual([]);
  expect(next.table.every(row => row.w + row.d + row.l === 0)).toBe(true);
});

function manager() {
  return render(<MemoryRouter initialEntries={['/club-manager']}><ClubManagerContents requestedSlot="active" /></MemoryRouter>);
}

function chooseOpponent(opponent: { club: string; league: string }) {
  fireEvent.change(screen.getByLabelText('Opponent league'), { target: { value: opponent.league } });
  fireEvent.change(screen.getByLabelText('Opponent club'), { target: { value: opponent.club } });
  fireEvent.click(screen.getByRole('button', { name: 'Send friendly invitation' }));
}

it('uses the completed-season route, survives reload, and preserves the result in next season Home', async () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(completedSeason()));
  const first = manager();
  fireEvent.click(await screen.findByText('Preseason friendlies', {}, { timeout: 10000 }));
  const opening = loadCareer()!;
  const accepted = candidate(opening, 'accepted');
  const declined = candidate(opening, 'declined');
  const before = seasonBytes(opening);
  chooseOpponent(declined);
  expect(within(screen.getByRole('list', { name: 'Friendly invitations' })).getByText(/Declined/)).toHaveTextContent(declined.club);

  const oldBytes = localStorage.getItem(SAVE_KEY);
  const set = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY) throw new Error('Save unavailable');
    set.call(this, key, value);
  });
  chooseOpponent(accepted);
  expect(screen.getByText('The friendly could not be saved. Try again.')).toBeVisible();
  expect(localStorage.getItem(SAVE_KEY)).toBe(oldBytes);
  expect(screen.queryByRole('button', { name: `Play friendly against ${accepted.club}` })).toBeNull();
  refusal.mockRestore();

  chooseOpponent(accepted);
  expect(loadCareer()?.offseasonFriendlies?.invitations[1]).toMatchObject({ club: accepted.club, status: 'accepted' });
  first.unmount();

  manager();
  fireEvent.click(await screen.findByText('Preseason friendlies', {}, { timeout: 10000 }));
  fireEvent.change(screen.getByLabelText('Friendly tactics'), { target: { value: 'defensive' } });
  fireEvent.click(screen.getByRole('button', { name: `Play friendly against ${accepted.club}` }));
  const played = loadCareer()!;
  const match = offseasonFriendliesOf(played)?.invitations[1];
  if (match?.status !== 'played') throw new Error('The exhibition was not saved');
  const score = `${played.clubName} ${match.homeGoals}-${match.awayGoals} ${match.club}`;
  expect(screen.getByText(score)).toBeVisible();
  expect(seasonBytes(played)).toBe(before);
  expect(screen.getByRole('button', { name: 'Continue to Season 2' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Season 2' }));
  fireEvent.click(await screen.findByText('Preseason friendly results', {}, { timeout: 10000 }));
  expect(screen.getByText(score)).toBeVisible();
  expect(loadCareer()).toMatchObject({ season: 2, week: 0, resultLog: [], offseasonFriendlies: played.offseasonFriendlies });
}, 30000);
