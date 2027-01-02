import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MatchdayQualifier } from '@/components/soccer-career/PlayedLeagueSeason';
import { ClubCupReport } from '@/components/soccer-career/ClubCupReport';
import { OfferCupRoute, TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import { clubCupEntry, currentCupClub, playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { FALLBACK_CLUBS as clubs, acceptOffer, advanceProSeason, advanceYouthYear, canOfferContinentalFinal,
  advanceCareerPlayedLeague, pokalMatchView, readPendingPlayedLeague, type PlayedCareerAction,
  initCareer, nextSeasonYear, repairCareer, type CareerState } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { CupPlayback } from '@/components/soccer-career/CupPlayback';
import { cupReplayKey } from '@/components/soccer-career/cupBookmarks';
import { savedCupReplay, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { leaguePathView } from '@/lib/soccerEuropeanQualifying';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { vi.restoreAllMocks(); cleanup(); });

function reload(state: CareerState) {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(state, 1)) as CareerState);
}

function graduate(name = 'Jo Fields', club = 'Werder Bremen') {
  const random = vi.spyOn(Math, 'random');
  const seed = (x: number) => random.mockImplementation(() =>
    (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  let career: CareerState = {
    ...initCareer(name, 'Germany', 'ST', '2000-04', stats, 81, 2000, clubs, null, 88, null, null, club, 13),
    historicalLeagueFields: 1, historicalBundesliga: 1, growthCurveVersion: 1,
    germanOpeningEntry: 1, germanOpeningFrom: 2005, europeanAccess: 2,
  };
  seed(12309);
  for (let i = 13; i < 17; i++) career = reload(advanceYouthYear(career, clubs));
  expect(career.phase).toBe('contract_offer');
  expect(nextSeasonYear(career)).toBe(2005);
  const offer = career.pendingOffers.find(o => o.club.name === club)!;
  expect(offer).toBeDefined();
  seed(12310);
  const signed = reload(acceptOffer(career, offer));
  expect(signed.currentClub).toBe(club);
  return { career, signed, offer, seed };
}

const entry = (s: CareerState) => clubCupEntry(s, nextSeasonYear(s), currentCupClub(s));

it('takes a 13-year-old from the 2000 academy to Basel in 2005, with a save between legs', () => {
  const { career, signed, offer, seed } = graduate();
  const view = render(<OfferCupRoute career={career} club={offer.club} />);
  expect(screen.getByText(/10 Aug 2005 · Away at Basel/)).toBeVisible();
  let state = signed;
  const outlook = () => view.rerender(<TournamentRoutes career={state} onPatch={fn => { state = reload(fn(state)); }} />);
  outlook();
  expect(screen.getByText('Away at Basel')).toBeVisible();
  expect(screen.getByText('10 Aug 2005')).toBeVisible();
  expect(screen.getByText(/Third qualifying round · Leg 1/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play leg 1' })).toBeDisabled();
  fireEvent.click(screen.getByText('Push forward'));
  fireEvent.click(screen.getByText('Play leg 1'));
  expect(state.qualifyingPath?.calls).toEqual(['attack']);
  const half = leaguePathView(entry(state).path!);
  expect(half.rounds[0][0].legs).toHaveLength(1);
  expect(half.winners).toEqual([]);
  expect(playCareerQualifier(state, 0, 'balance')).toBe(state);
  outlook();
  expect(screen.getByText('Home to Basel')).toBeVisible();
  expect(screen.getByText('24 Aug 2005')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play leg 2' })).toBeDisabled();
  fireEvent.click(screen.getByText('Stay compact'));
  fireEvent.click(screen.getByText('Play leg 2'));
  outlook();
  const result = leaguePathView(entry(state).path!);
  expect(result.rounds[0][0].legs[0]).toEqual(half.rounds[0][0].legs[0]);
  expect(result.rounds[0][0].legs).toHaveLength(2);
  expect(canOfferContinentalFinal(state)).toBe(result.through);
  expect(playCareerQualifier(state, 2, 'attack')).toBe(state);
  expect(state.seasons).toEqual(signed.seasons);
  expect(screen.queryByRole('button', { name: /Play leg/ })).not.toBeInTheDocument();
  seed(1388345438);
  const done = reload(advanceProSeason(state, clubs, true));
  expect(done.qualifyingPath).toBeUndefined();
  expect(done.lastUCLResult).toMatchObject({ qualified: result.through, qualifying: state.qualifyingPath });
  expect(done.seasons.at(-1)?.clubCupRun?.qualifying).toEqual(state.qualifyingPath);
  view.rerender(<ClubCupReport career={done} />);
  expect(screen.getByText(/Leg 1 · 10 Aug 2005/)).toBeVisible();
  expect(screen.getByText(/Leg 2 · 24 Aug 2005/)).toBeVisible();
  expect(screen.getByText(result.through ? 'You made the group stage!' : 'Your run ends in qualifying.')).toBeVisible();
});

it('plays Basel between league games and keeps each result visible across reloads', () => {
  const { signed, seed } = graduate();
  const dated: CareerState = {
    ...signed, historicalBundesligaCalendar: 1, historicalPokalPlayer: 1, historicalPokalPlay: 1,
    historicalPokalKicks: 1, historicalPokalExtraTime: 1, historicalPokalCalendar: 1,
    historicalPokalFrom: 2022, germanLeaguePhaseCalendar: 1, europeanKnockoutRules: 1,
  };
  const preview = render(<TournamentRoutes career={dated} onPatch={vi.fn()} />);
  expect(screen.getByText(/Play matchdays to take on Basel/)).toBeVisible();
  expect(screen.queryByText('Play leg 1')).toBeNull();
  preview.unmount();
  seed(1388345438);
  let state = reload(advanceProSeason(dated, clubs, true, false, false, true));
  const view = () => readPendingPlayedLeague(state)!;
  const apply = (action: PlayedCareerAction) => {
    const next = advanceCareerPlayedLeague(state, clubs, action);
    expect(next).not.toBe(state);
    state = reload(next);
  };
  const reject = (action: PlayedCareerAction) => expect(advanceCareerPlayedLeague(state, clubs, action)).toBe(state);
  expect(view().nextOwn).toMatchObject({ date: '2005-08-06', away: 'Arminia Bielefeld' });
  const fixture = view().qualifier!.fixture;
  reject({ kind: 'qualifier', fixture, call: 'attack' });
  apply({ kind: 'round' });
  expect(view().qualifier).toMatchObject({ due: true, day: '2005-08-10', leg: 1 });
  const panel = (disabled = false) => <MatchdayQualifier game={view().qualifier!} disabled={disabled} onAction={apply} />;
  const first = render(panel(true));
  expect(screen.getByText('Push forward')).toBeDisabled();
  first.rerender(panel());
  expect(screen.getByText('Play leg 1')).toBeDisabled();
  fireEvent.click(screen.getByText('Push forward'));
  fireEvent.click(screen.getByText('Play leg 1'));
  expect(view().qualifier?.path.calls).toEqual(['attack']);
  reject({ kind: 'qualifier', fixture, call: 'attack' });
  reject({ kind: 'round' });
  first.rerender(panel());
  expect(screen.getByText('Full time · First leg')).toBeVisible();
  expect(screen.queryByText('Play leg 2')).toBeNull();
  fireEvent.click(screen.getByText('Continue'));
  first.unmount();
  reject({ kind: 'qualifier-continue', fixture });
  expect(view().nextOwn).toMatchObject({ date: '2005-08-14', home: 'Mainz' });
  apply({ kind: 'round' });
  const cup = pokalMatchView(state)!;
  expect(cup).toMatchObject({ step: 'ready', opponent: 'SG Wattenscheid 09', opening: { date: '2005-08-20' } });
  apply({ kind: 'pokal', fixture: cup.fixture, step: 'sim' });
  expect(pokalMatchView(state)?.step).toBe('result');
  expect(view().qualifier?.due).toBe(false);
  reject({ kind: 'qualifier', fixture: view().qualifier!.fixture, call: 'contain' });
  apply({ kind: 'pokal', fixture: cup.fixture, step: 'confirm' });
  expect(view().qualifier).toMatchObject({ due: true, day: '2005-08-24', leg: 2 });
  reject({ kind: 'qualifier', fixture, call: 'contain' });
  const second = render(panel());
  expect(screen.getByText('Home to Basel')).toBeVisible();
  fireEvent.click(screen.getByText('Stay compact'));
  fireEvent.click(screen.getByText('Play leg 2'));
  second.rerender(panel());
  expect(view().qualifier?.path.calls).toEqual(['attack', 'contain']);
  fireEvent.click(screen.getByText('Continue'));
  expect(view().roundsPlayed).toBe(2);
  expect(view().nextOwn).toMatchObject({ date: '2005-08-27', away: 'Stuttgart' });
});

it('reopens a qualifying shootout with both leg scores and only reveals the winner on the last step', () => {
  const { signed, seed } = graduate('Player 2');
  const start: CareerState = {
    ...signed, historicalBundesligaCalendar: 1, historicalPokalPlayer: 1, historicalPokalPlay: 1,
    historicalPokalKicks: 1, historicalPokalExtraTime: 1, historicalPokalCalendar: 1,
    historicalPokalFrom: 2022, germanLeaguePhaseCalendar: 1, europeanKnockoutRules: 1,
  };
  seed(1388345438);
  let state = reload(advanceProSeason(start, clubs, true, false, false, true));
  for (let i = 0; i < 120; i++) {
    const view = readPendingPlayedLeague(state)!;
    const q = view.qualifier;
    const cup = pokalMatchView(state);
    let action: PlayedCareerAction;
    if (q?.due) {
      action = q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
        : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? 'contain' : 'attack' };
    } else if (cup) {
      action = { kind: 'pokal', fixture: cup.fixture, step: cup.step === 'ready' ? 'sim' : 'confirm' };
    } else if (view.pending) action = { kind: 'goal', id: view.pending.id, choice: 'fast' };
    else if (view.tiebreak) action = { kind: 'tiebreak', id: view.tiebreak.id };
    else if (view.state === 'finished') {
      seed(17844);
      action = { kind: 'finish' };
    } else action = { kind: 'next-decision' };
    const next = advanceCareerPlayedLeague(state, clubs, action);
    expect(next).not.toBe(state);
    state = reload(next);
    if (action.kind === 'finish') break;
  }

  const raw = JSON.stringify(state);
  const row = state.seasons.at(-1)!;
  const cup = savedSeasonCompetitions(state, row).find(c => c.id === 'qualifying')!;
  const old = savedCupSteps(state, row, cup, 1);
  const identity = cupReplayKey('bremen-test', state, row, cup, 1, old);
  const review = savedCupReplay(state, row, cup, 1);
  expect(review.steps).toEqual(old);
  expect(review.steps.map(step => step.score)).toEqual([[1, 1], [1, 1], [1, 1], [6, 5]]);
  render(<CupPlayback identity={identity} club={row.club} opponent="Basel" {...review}>{null}</CupPlayback>);
  fireEvent.click(screen.getByRole('button', { name: 'Replay cup tie' }));
  expect(screen.getByText('Away')).toBeVisible();
  expect(screen.queryByText(/on aggregate/)).toBeNull();
  for (const label of ['90 minutes', 'After extra time', 'Penalty result']) {
    fireEvent.click(screen.getByRole('button', { name: 'Next moment' }));
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.getByText('2-2 on aggregate')).toBeVisible();
    expect(screen.queryByText('Home · Through on penalties') !== null).toBe(label === 'Penalty result');
  }
  expect(screen.getByText('6-5')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Previous moment' }));
  expect(screen.queryByText(/Through/)).toBeNull();
  expect(screen.getByText('2-2 on aggregate')).toBeVisible();
  expect(JSON.stringify(state)).toBe(raw);
});

it('keeps old Bundesliga matchdays undated and rejects switching schedules mid-season', () => {
  const { signed, seed } = graduate();
  seed(1388345438);
  const old = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPendingPlayedLeague(old)!.nextOwn?.date).toBeUndefined();
  expect(readPendingPlayedLeague(old)!.qualifier).toBeUndefined();
  const ledger = old.pendingPlayedLeague!.ledger;
  ledger.germanCalendar = 'bundesliga-v1';
  expect(readPendingPlayedLeague(old)).toBeNull();
});

it('keeps earlier saves, stale decisions, missing years and a changed employer separate', () => {
  const { signed } = graduate();
  const old = reload({ ...signed, germanOpeningFrom: undefined });
  expect(entry(old).path).toBeUndefined();
  expect(playCareerQualifier(old, 0, 'attack')).toBe(old);
  const mid = reload(playCareerQualifier(signed, 0, 'balance'));
  expect(entry({ ...mid, playerName: 'Another player' }).path?.calls).toEqual([]);
  expect(entry({ ...mid, qualifyingPath: { ...mid.qualifyingPath!, year: 2006 } }).path?.calls).toEqual([]);
  expect(entry({ ...mid, currentClub: 'Stuttgart' })).toMatchObject({ status: 'out', reason: 'opening' });
  expect(entry({ ...mid, currentClub: 'Bayern Munich' })).toMatchObject({ status: 'in', reason: 'opening' });
  expect(entry({ ...signed, historicalBundesliga: undefined }).path).toBeUndefined();
  expect(entry({ ...signed, germanOpeningEntry: undefined }).path).toBeUndefined();
  expect(entry({ ...signed, seasons: signed.seasons.filter(s => s.year !== 2002) }).path).toBeUndefined();
  expect(entry({ ...signed, currentClubCountry: 'England' }).path).toBeUndefined();
});

it.each([['Stuttgart', false], ['Bayern Munich', true]] as const)(
  'uses the previous table instead of club tier after signing for %s', (club, qualified) => {
    const { signed, seed } = graduate('Jo Fields', club);
    const state = { ...signed, currentClubTier: qualified ? 4 : 1 };
    expect(entry(state)).toMatchObject({ status: qualified ? 'in' : 'out', reason: 'opening' });
    seed(1388345438);
    const done = reload(advanceProSeason(state, clubs, true));
    expect(done.lastUCLResult?.qualified).toBe(qualified);
    render(<ClubCupReport career={done} />);
    if (!qualified) expect(screen.getByText('This club missed out before your first pro season.')).toBeVisible();
    expect(screen.queryByText(/simulated qualification/)).not.toBeInTheDocument();
  });

it.each([[2005, 3], [2010, 3], [2011, 4], [2016, 4], [2017, 4]] as const)(
  'uses a valid quick finish in %i only for the club that earned it', (year, place) => {
    const { signed } = graduate();
    const club = 'Dortmund';
    const row = { ...cupSeason, year, club, clubCountry: 'Germany', leagueTitle: false, leagueSize: 18, leagueFinish: place };
    const state = { ...signed, currentClub: club, currentClubTier: 1, seasons: [row] };
    const current = entry(state);
    expect(current.status).toBe(year < 2017 ? 'draw' : 'in');
    expect(!!current.path?.german).toBe(year < 2017);
    expect(entry({ ...state, seasons: [{ ...row, leagueFinish: place - 1 }] }).status).toBe('in');
    expect(entry({ ...state, seasons: [{ ...row, leagueFinish: place + 1 }] }).status).toBe('out');
    expect(entry({ ...state, currentClub: 'Stuttgart' }).path).toBeUndefined();
    for (const bad of [{ leagueSize: 20 }, { leagueTitle: true }, { leagueFinish: 3.5 }]) {
      expect(entry({ ...state, seasons: [{ ...row, ...bad }] }).path).toBeUndefined();
    }
    expect(entry({ ...state, germanOpeningFrom: undefined }).path).toBeUndefined();
  });
