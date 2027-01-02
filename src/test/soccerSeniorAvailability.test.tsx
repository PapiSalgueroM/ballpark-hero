import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LastSummer, TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import {
  advanceCareerPlayedLeague, advanceProSeason, readPendingPlayedLeague, FALLBACK_CLUBS as clubs, firstSeniorPlan, initCareer, repairCareer, setFirstSeniorPlan,
  type CareerState,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { readNationsLeagueCampaign } from '@/lib/soccerNationsLeague';
import { NationsLeagueRun } from '@/components/soccer-career/NationsLeagueCampaign';
import { LeagueDutyCard } from '@/components/soccer-career/LeagueDutyCard';
import { PLAYED_PREMIER_BOOK_V1 } from '@/lib/soccerCareerPlayedLeagueBook';
import { readPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { leagueDutyWindows } from '@/lib/soccerCareerSeniorWindows';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function prospect(year = 2026, nation = 'England', age = 22, overall = 88) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('senior intake ' + year + ' ' + nation));
  const club = clubs.find(c => c.name === 'Chelsea')!;
  const skills = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const state = initCareer('Jordan Silva', nation, 'ST', year < 2010 ? '2000s' : '2020-24', skills, overall, year - 3, clubs);
  state.seasons.push({ ...state.seasons[0], year: year - 1, club: club.name, clubCountry: club.country,
    clubTier: club.tier, type: 'playing', apps: 42, leagueApps: 33, rating: 7.7, age, goals: 18 });
  Object.assign(state, { phase: 'playing', age, overall, contractYearsLeft: 4, currentClub: club.name,
    currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league });
  return state;
}

function play(s: CareerState, seed: number) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('intake play ' + seed));
  let time = Date.UTC(2026, 8, 30);
  vi.spyOn(Date, 'now').mockImplementation(() => time++);
  return advanceProSeason(structuredClone(s), clubs, true);
}

function reload(s: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(s, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save did not reopen');
  return repairCareer(saved as CareerState);
}

describe('First senior call-up availability', () => {
  it('keeps the automatic route byte-identical when accepting or changing back', () => {
    const original = prospect();
    expect(setFirstSeniorPlan(original, 2026, false)).toBe(original);
    const held = setFirstSeniorPlan(original, 2026, true);
    expect(firstSeniorPlan(reload(held))?.deferred).toBe(true);
    expect(setFirstSeniorPlan(held, 2026, true)).toBe(held);
    const available = setFirstSeniorPlan(held, 2026, false);
    expect(JSON.stringify(available)).toBe(JSON.stringify(original));
    const ordinary = play(original, 48);
    const next = Math.random();
    const restored = play(available, 48);
    expect(Math.random()).toBe(next);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(ordinary));
    expect(ordinary.intStats.caps).toBe(16);
  });

  it('keeps the same club season, plays the national calendar and awards no personal caps or medal', () => {
    const original = prospect();
    const normal = play(original, 48);
    const held = play(reload(setFirstSeniorPlan(original, 2026, true)), 48);
    const row = held.seasons.at(-1)!;
    expect(row).toMatchObject({ year: 2026, deferredNation: 'England', intApps: 0, intGoals: 0, intAssists: 0,
      intRating: 0, tournamentResult: null });
    expect(readNationsLeagueCampaign(row)).toMatchObject({ apps: 0, selected: false });
    expect(readNationsLeagueCampaign(row)?.matches.length).toBeGreaterThan(0);
    expect(held.lastTournament?.name).toContain('World Cup');
    expect(held.lastTournament?.champion).toBeTruthy();
    expect(held.pendingTournament).toBeFalsy();
    expect(held.internationalCareer).toBe(false);
    expect(held.intStats).toEqual(original.intStats);
    expect(held.seniorDeferral).toBeUndefined();
    for (const key of ['leagueFinish', 'leagueTitle', 'apps', 'goals', 'assists', 'cupRun', 'clubCupRun'] as const)
      expect(row[key]).toEqual(normal.seasons.at(-1)![key]);
    const after = reload(held);
    render(<LastSummer career={after} />);
    expect(screen.getByText(/You chose club football only/)).toBeVisible();
    const following = { ...after, phase: 'playing' as const, pendingSummary: null, pendingNews: [], pendingEvents: [], pendingOffers: [] };
    expect(firstSeniorPlan(following)?.deferred).toBe(false);
    expect(play(following, 148).intStats).toMatchObject({ caps: 4, debutYear: 2027 });
  });

  it('does not defer a different season or nation and ignores damaged optional data', () => {
    const c = prospect();
    const choice = setFirstSeniorPlan(c, 2026, true).seniorDeferral!;
    for (const record of [null, {}, 'skip', { ...choice, year: 2027 }, { ...choice, age: 21 },
      { ...choice, nation: 'France' }, { ...choice, v: 2 }]) {
      const altered = Object.assign(structuredClone(c), { seniorDeferral: record });
      expect(firstSeniorPlan(altered)?.deferred).toBe(false);
      expect(play(altered, 48).intStats.caps).toBe(16);
    }
    expect(setFirstSeniorPlan(c, 2025, true)).toBe(c);
  });

  it.each([[2026, 'England'], [2028, 'France'], [2026, 'Brazil'], [2026, 'Portugal']] as const)(
    'keeps the club season and the saved choice through league decisions in %i for %s', (year, nation) => {
      const c = prospect(year, nation);
      const playLeague = (defer: boolean) => {
        vi.spyOn(Math, 'random').mockImplementation(keyedRng('test senior live ' + year));
        const plan = setFirstSeniorPlan(c, year, defer);
        let state = advanceProSeason(plan, clubs, true, false, false, true);
        expect(state.phase).toBe('played_league');
        for (let step = 0; state.pendingPlayedLeague && step < 80; step++) {
          const saved = reload(state);
          const view = readPendingPlayedLeague(saved)!;
          expect(setFirstSeniorPlan(saved, year, !defer)).toBe(saved);
          expect(saved.seniorDeferral?.nation).toBe(defer ? nation : undefined);
          state = advanceCareerPlayedLeague(saved, clubs,
            view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
              : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id }
                : view.state === 'finished' ? { kind: 'finish' } : { kind: 'next-decision' });
          expect(state).not.toBe(saved);
        }
        const row = state.seasons.at(-1)!;
        expect(row.year).toBe(year);
        expect(row.playedLeague?.rounds).toHaveLength(38);
        expect(state.seniorDeferral).toBeUndefined();
        return row;
      };
      const available = playLeague(false);
      const deferred = playLeague(true);
      expect(available.intApps).toBeGreaterThan(0);
      expect(deferred.intApps).toBe(0);
      expect(deferred.deferredNation).toBe(nation);
      for (const key of ['playedLeague', 'leagueFinish', 'leagueTitle', 'clubCupRun', 'goals', 'assists', 'apps', 'rating', 'domesticCup'] as const)
        expect(deferred[key]).toEqual(available[key]);
    });

  it('uses the selection age, protects retirees and does not change a season in progress', () => {
    const c = prospect();
    for (const age of [17, 32]) expect(firstSeniorPlan({ ...c, age })?.age).toBe(age + 1);
    for (const patch of [{ age: 16 }, { age: 33 }, { internationalCareer: true }, { matchFixBanned: 2 }, { prisonSeasons: 1 },
      { phase: 'played_league' as const }, { intStats: { ...c.intStats, isRetired: true } },
      { intStats: { ...c.intStats, caps: 2 } }, { intStats: { ...c.intStats, debutYear: 2025 } }]) {
      const other = { ...c, ...patch };
      expect(firstSeniorPlan(other)).toBeNull();
      expect(setFirstSeniorPlan(other, 2026, true)).toBe(other);
    }
  });

  it('lets a player reconsider before the last eligible season and rejects a stale button', () => {
    const original = prospect(2024, 'France', 32);
    let state = original;
    const onPatch = (change: (value: CareerState) => CareerState) => { state = change(state); };
    const { rerender } = render(<TournamentRoutes career={state} onPatch={onPatch} />);
    expect(screen.getByText(/last season to earn/)).toBeVisible();
    const only = screen.getByRole('button', { name: 'Club only' });
    fireEvent.click(only);
    const held = state;
    fireEvent.click(only);
    expect(state).toBe(held);
    rerender(<TournamentRoutes career={state} onPatch={onPatch} />);
    expect(only).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/sit out all senior/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Accept if picked' }));
    expect(state).toEqual(original);
  });
});

function datedLeague(year = 2026, age = 22) {
  const c = prospect(year, 'England', age);
  c.playedLeagueBook = PLAYED_PREMIER_BOOK_V1;
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('test senior live ' + year));
  return advanceProSeason(c, clubs, true, false, false, true);
}

function playTo(s: CareerState, target: number) {
  for (let i = 0; i < target * 3 + 3; i++) {
    const view = readPendingPlayedLeague(s)!;
    if (view.roundsPlayed === target) return s;
    const next = advanceCareerPlayedLeague(s, clubs, view.pending
      ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
      : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' } : { kind: 'round' });
    expect(next).not.toBe(s);
    s = next;
  }
  throw Error('Matchday not reached');
}

describe('Club fixtures and the first senior break', () => {
  it('counts clear days and records both boundaries as clashes, without changing the saved fixtures', () => {
    const view = readPendingPlayedLeague(datedLeague())!;
    const before = JSON.stringify(view.rounds);
    const windows = leagueDutyWindows(view);
    expect(windows).toEqual([
      expect.objectContaining({ before: expect.objectContaining({ round: 5 }), after: expect.objectContaining({ round: 6 }),
        clashes: [], daysBefore: 1, daysAfter: 3 }),
      expect.objectContaining({ clashes: [], daysBefore: 1, daysAfter: 3 }),
    ]);
    expect(JSON.stringify(view.rounds)).toBe(before);
    const game = (i: number) => view.rounds[i].matches.find(m => m.home === view.club || m.away === view.club)!;
    game(4).date = '2026-09-21';
    game(5).date = '2026-10-06';
    const clashes = leagueDutyWindows(view)[0].clashes;
    expect(clashes.map(m => m.round)).toEqual([5, 6]);
    expect(clashes.map(m => m.opponent)).toEqual([4, 5].map(i => game(i).home === view.club ? game(i).away : game(i).home));
    game(4).date = '2026-09-20';
    game(5).date = '2026-10-07';
    expect(leagueDutyWindows(view)[0]).toMatchObject({ clashes: [], daysBefore: 0, daysAfter: 0 });
    for (const day of [undefined, '2026-09-31', '2026-10-07', '2026-10-08']) {
      game(4).date = day;
      expect(leagueDutyWindows(view)).toEqual([]);
    }
  });

  it('rejects stale responses, mid-match changes and late replies even after reloading', () => {
    const start = datedLeague();
    const fixture = readPendingPlayedLeague(start)!.nextOwn!.id;
    const stale = { kind: 'senior-availability', fixture, deferred: true } as const;
    const live = advanceCareerPlayedLeague(start, clubs, { kind: 'kickoff', fixture });
    expect(readPendingPlayedLeague(live)?.live).toBeTruthy();
    expect(advanceCareerPlayedLeague(live, clubs, stale)).toBe(live);
    const last = reload(playTo(start, 5));
    expect(advanceCareerPlayedLeague(last, clubs, stale)).toBe(last);
    const view = readPendingPlayedLeague(last)!;
    expect(view.duty?.answer).toMatchObject({ deferred: false, deadline: 6, fixture: view.nextOwn!.id });
    const choice = { ...stale, fixture: view.nextOwn!.id };
    const deferred = advanceCareerPlayedLeague(last, clubs, choice);
    expect(deferred.pendingPlayedLeague).toBe(last.pendingPlayedLeague);
    expect(advanceCareerPlayedLeague(deferred, clubs, choice)).toBe(deferred);
    const saved = reload(deferred);
    expect(readPendingPlayedLeague(saved)?.duty?.answer?.deferred).toBe(true);
    const undone = advanceCareerPlayedLeague(saved, clubs, { ...choice, deferred: false });
    expect(undone).toEqual(last);
    const next = reload(playTo(saved, 6));
    const locked = readPendingPlayedLeague(next)!;
    expect(locked.duty?.answer?.fixture).toBeUndefined();
    expect(locked.duty?.answer?.deferred).toBe(true);
    expect(advanceCareerPlayedLeague(next, clubs, { ...choice, fixture: locked.nextOwn!.id, deferred: false })).toBe(next);
  });

  it('never infers a deadline in an undated or unconfirmed season', () => {
    const undated = advanceProSeason(prospect(), clubs, true, false, false, true);
    for (const state of [undated, datedLeague(2028)]) {
      const view = readPendingPlayedLeague(state)!;
      expect(view).toBeTruthy();
      expect(view.duty).toBeUndefined();
      expect(advanceCareerPlayedLeague(state, clubs,
        { kind: 'senior-availability', fixture: view.nextOwn!.id, deferred: true })).toBe(state);
    }
  });

  it('shows both gaps, the opponent, the real decision deadline and the age limit', () => {
    const view = readPendingPlayedLeague(datedLeague(2026, 32))!;
    const duty = view.duty!;
    const onAction = vi.fn();
    render(<LeagueDutyCard duty={duty} disabled={false} onAction={onAction} />);
    fireEvent.click(screen.getByText('International breaks'));
    expect(screen.getByText(/last season to earn a first call-up/)).toBeVisible();
    expect(screen.getByText(/locks when you play or sim matchday 6/)).toBeVisible();
    expect(screen.getAllByText(/1 full day before the break · 3 full days after/)).toHaveLength(2);
    expect(screen.getByText(duty.windows[0].after.opponent, { exact: false })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Club only' }));
    expect(onAction).toHaveBeenCalledWith({ kind: 'senior-availability', fixture: view.nextOwn!.id, deferred: true });
  });
});

it('distinguishes selection without playing from a first cap, including a later debut', () => {
  const c = prospect(2026, 'England', 22, 77);
  c.playerName = 'Youth 560';
  const s = reload(play(c, 560));
  const season = s.seasons.at(-1)!;
  const campaign = readNationsLeagueCampaign(season)!;
  expect(campaign).toMatchObject({ nation: 'England', selected: true, apps: 0, goals: 0, assists: 0 });
  expect(campaign.matches).toHaveLength(6);
  expect(campaign.matches.every(match => !match.player)).toBe(true);
  expect(s.intStats).toMatchObject({ caps: 0, debutYear: null, debutAge: null });
  expect(season.intApps).toBe(0);
  expect(season.tournamentResult).toBe('Not Selected');
  const report = render(<NationsLeagueRun campaign={campaign} />);
  expect(screen.getByText(/made the squad but didn’t play/)).toBeVisible();
  report.rerender(<NationsLeagueRun campaign={{ ...campaign, selected: false }} />);
  expect(screen.queryByText(/made the squad/)).toBeNull();
  report.unmount();
  const next = { ...s, phase: 'playing' as const, pendingNews: [], pendingEvents: [], pendingOffers: [],
    pendingSummary: null, pendingBallonDor: null, pendingTournament: null };
  expect(firstSeniorPlan(next)?.previousCall).toBe(2026);
  render(<TournamentRoutes career={next} onPatch={vi.fn()} />);
  expect(screen.getByText(/still waiting for your first cap/)).toBeVisible();
  expect(screen.queryByText(/First call-up review/)).toBeNull();
  expect(firstSeniorPlan({ ...next, nationality: 'France' })?.previousCall).toBeUndefined();
  const stayed = reload(play(setFirstSeniorPlan(next, 2027, true), 0));
  expect(stayed.intStats).toMatchObject({ caps: 0, debutYear: null });
  const played = reload(play(next, 0));
  expect(played.intStats).toMatchObject({ caps: 2, debutYear: 2027, debutAge: 24 });
  expect(played.events.some(line => line.includes('First cap for England!'))).toBe(true);
  expect(played.events.some(line => line.includes('First international call-up'))).toBe(false);
});

describe('Dated Premier League invitations', () => {
  function open(capped = false) {
    const c = prospect();
    c.nationsLeagueCalendar = 1;
    if (capped) {
      c.internationalCareer = true;
      c.intStats = { ...c.intStats, caps: 8, debutYear: 2025 };
    }
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('test senior live 2026'));
    return advanceProSeason(c, clubs, true, false, false, true);
  }

  it('shows the invite only when due and guards the club fixture, start date and kickoff', () => {
    const state = open();
    expect(state.pendingPlayedLeague?.ledger.book).toBeUndefined();
    const view = readPendingPlayedLeague(state)!;
    expect(view.duty?.windows.every(w => !w.invitation)).toBe(true);
    const last = reload(playTo(state, 5));
    const day = readPendingPlayedLeague(last)!;
    const call = day.duty!.windows[0].invitation!;
    expect(call).toMatchObject({ role: 'Starter', start: '2026-09-21', declined: false, fixture: day.nextOwn!.id });
    expect(call.appearances).toBeUndefined();
    expect(day.duty!.windows[1].invitation).toBeUndefined();
    const response = { kind: 'senior-invitation', decline: true, start: call.start, fixture: call.fixture! } as const;
    const act = vi.fn();
    render(<LeagueDutyCard duty={day.duty!} onAction={act} disabled={false} />);
    fireEvent.click(screen.getByText('International breaks'));
    fireEvent.click(screen.getByRole('button', { name: 'Skip this break' }));
    expect(act).toHaveBeenCalledWith(response);
    expect(advanceCareerPlayedLeague(state, clubs, response)).toBe(state);
    expect(advanceCareerPlayedLeague(last, clubs, { ...response, start: '2026-11-09' })).toBe(last);
    const live = advanceCareerPlayedLeague(last, clubs, { kind: 'kickoff', fixture: response.fixture });
    expect(readPendingPlayedLeague(live)?.live).toBeTruthy();
    expect(advanceCareerPlayedLeague(live, clubs, response)).toBe(live);
    const closed = reload(playTo(last, 6));
    expect(advanceCareerPlayedLeague(closed, clubs, response)).toBe(closed);
    expect(readPendingPlayedLeague(closed)?.duty?.windows[0].invitation?.appearances)
      .toEqual(['2026-09-26', '2026-09-29', '2026-10-03', '2026-10-06']);
    expect(closed.intStats.caps).toBe(0);
  });

  it('books the break once at review, without replacing declined matches with other caps', () => {
    const before = reload(playTo(open(), 5));
    const skip = advanceCareerPlayedLeague(before, clubs, { kind: 'senior-invitation', decline: true,
      fixture: readPendingPlayedLeague(before)!.nextOwn!.id, start: '2026-09-21' });
    function complete(state: CareerState) {
      vi.spyOn(Math, 'random').mockImplementation(keyedRng('invitation review'));
      const end = playTo(reload(state), 38);
      const result = reload(advanceCareerPlayedLeague(end, clubs, { kind: 'finish' }));
      const year = result.seasons.at(-1)!;
      expect(year.year).toBe(2026);
      expect(result.intStats.caps).toBe(year.intApps);
      expect(year.nationsLeague!.matches.filter(m => m.player)).toHaveLength(year.nationsLeague!.apps);
      return year;
    }
    const joined = complete(before);
    const skipped = complete(skip);
    expect(skipped.intApps).toBe(joined.intApps! - 4);
    expect(skipped.nationsLeague!.apps).toBe(joined.nationsLeague!.apps - 4);
    expect(skipped.nationsLeague!.matches.slice(4)).toEqual(joined.nationsLeague!.matches.slice(4));
    expect(skipped.playedLeague).toEqual(joined.playedLeague);
    render(<NationsLeagueRun campaign={skipped.nationsLeague!} />);
    expect(screen.getAllByText('You skipped this break')).toHaveLength(4);
  });

  it.each([false, true])('declines one invitation and returns in November through reloads, previously capped %s', capped => {
    const last = reload(playTo(open(capped), 5));
    const view = readPendingPlayedLeague(last)!;
    expect(!!view.duty?.answer).toBe(!capped);
    const action = { kind: 'senior-invitation', decline: true, start: '2026-09-21', fixture: view.nextOwn!.id } as const;
    const skipped = reload(advanceCareerPlayedLeague(last, clubs, action));
    expect(skipped.pendingPlayedLeague?.ledger).toEqual(last.pendingPlayedLeague?.ledger);
    expect(readPendingPlayedLeague(skipped)?.duty?.windows[0].invitation?.declined).toBe(true);
    expect(advanceCareerPlayedLeague(skipped, clubs, action)).toBe(skipped);
    const undo = advanceCareerPlayedLeague(skipped, clubs, { ...action, decline: false });
    expect(undo).toEqual(last);
    const next = reload(playTo(skipped, 10));
    const duty = readPendingPlayedLeague(next)!.duty!;
    expect(duty.windows[0].invitation).toMatchObject({ declined: true, fixture: undefined });
    expect(duty.windows[1].invitation).toMatchObject({ role: 'Starter', declined: false });
    expect(duty.windows[1].invitation?.fixture).toBeTruthy();
    expect(advanceCareerPlayedLeague(next, clubs, { ...action, decline: false })).toBe(next);
    const back = reload(playTo(next, 11));
    expect(readPendingPlayedLeague(back)?.duty?.windows[1].invitation?.appearances)
      .toEqual(['2026-11-12', '2026-11-15']);
    expect(back.intStats.caps).toBe(capped ? 8 : 0);
  });
});

describe('Dated return from international duty', () => {
  const jump = { kind: 'next-decision' } as const;
  function beforeBreak() {
    const c = prospect();
    c.nationsLeagueCalendar = 1;
    c.nationsLeagueRecovery = 1;
    c.englishMatchStats = 1;
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('test senior live 2026'));
    const opened = advanceProSeason(c, clubs, true, false, false, true);
    const stop = advanceCareerPlayedLeague(opened, clubs, jump);
    expect(readPendingPlayedLeague(stop)?.roundsPlayed).toBe(5);
    return reload(stop);
  }

  it('stops jumps at each invitation, honours a refusal and applies the limit to one game only', () => {
    const first = beforeBreak();
    const view = readPendingPlayedLeague(first)!;
    const window = view.duty!.windows[0];
    expect(window.forecast).toMatchObject({ round: 6, planned: 90, minutes: 70, trips: 2, clearDays: 3 });
    expect(window.recovery).toBeUndefined();
    const declined = advanceCareerPlayedLeague(first, clubs, { kind: 'senior-invitation',
      start: window.invitation!.start, fixture: view.nextOwn!.id, decline: true });
    const joined = reload(advanceCareerPlayedLeague(first, clubs, jump));
    const skipped = reload(advanceCareerPlayedLeague(declined, clubs, jump));
    const j = joined.pendingPlayedLeague!.ledger, s = skipped.pendingPlayedLeague!.ledger;
    expect(j.rounds).toHaveLength(10);
    expect(j.edition).toBe(s.edition);
    expect(j.player).toEqual(s.player);
    expect(j.rounds[5].appearance).toEqual({ onAt: 1, offAt: 71 });
    expect(s.rounds[5].appearance).toEqual({ onAt: 1, offAt: 91 });
    expect(j.dutyReturns).toEqual([window.forecast]);
    expect(s.dutyReturns).toBeUndefined();
    expect(j.rounds.slice(6)).toEqual(s.rounds.slice(6));
    expect(j.rounds.map(r => r.scores)).toEqual(s.rounds.map(r => r.scores));
    expect(readPendingPlayedLeague(joined)?.duty?.windows[1].invitation?.fixture).toBeTruthy();
    const november = reload(advanceCareerPlayedLeague(joined, clubs, { kind: 'round' }));
    const report = readPendingPlayedLeague(november)!.duty!.windows[1].recovery!;
    expect(report).toMatchObject({ round: 11, planned: 90, minutes: 90, trips: 1, clearDays: 5 });
    render(<LeagueDutyCard duty={readPendingPlayedLeague(november)!.duty!} disabled={false} />);
    fireEvent.click(screen.getByText('International breaks'));
    expect(screen.getByText(/cut your shift from 90 to 70/)).toBeVisible();
    expect(screen.getByText('Your club minutes stay the same.')).toBeVisible();
  });

  it('uses the same minutes for live decisions and simulation and rejects altered history', () => {
    const first = beforeBreak();
    const fixture = readPendingPlayedLeague(first)!.nextOwn!.id;
    expect(advanceCareerPlayedLeague(first, clubs, { kind: 'kickoff', fixture: 'stale' })).toBe(first);
    const simulated = advanceCareerPlayedLeague(first, clubs, { kind: 'round' });
    let live = reload(advanceCareerPlayedLeague(first, clubs, { kind: 'kickoff', fixture }));
    for (let i = 0; i < 3; i++) {
      const match = readPendingPlayedLeague(live)!.live!;
      expect(match.appearance).toEqual({ onAt: 1, offAt: 71 });
      if (!match.stop) break;
      expect(match.stop.minute).toBeLessThan(71);
      live = reload(advanceCareerPlayedLeague(live, clubs, { kind: 'match-call', id: match.stop.id, choice: 'fast' }));
    }
    const saved = reload(advanceCareerPlayedLeague(live, clubs, { kind: 'whistle', fixture }));
    const ledger = saved.pendingPlayedLeague!.ledger;
    expect(ledger.dutyReturns).toEqual(simulated.pendingPlayedLeague!.ledger.dutyReturns);
    expect(ledger.rounds[5].goals).toEqual(simulated.pendingPlayedLeague!.ledger.rounds[5].goals);
    expect(ledger.rounds[5].scores).toEqual(simulated.pendingPlayedLeague!.ledger.rounds[5].scores);
    expect(ledger.rounds[5].appearance).toEqual({ onAt: 1, offAt: 71 });
    for (const change of [{ minutes: 90 }, { trips: 0 }, { round: 7 }, { dates: ['2026-09-25'] }]) {
      const broken = structuredClone(ledger);
      Object.assign(broken.dutyReturns![0], change);
      expect(readPlayedLeague(broken)).toBeNull();
    }
    const edited = structuredClone(ledger);
    edited.rounds[5].appearance = { onAt: 1, offAt: 91 };
    expect(readPlayedLeague(edited)).toBeNull();
    expect(readPlayedLeague(ledger)).toBeTruthy();
  });

  it('does not apply unplayed duty to an unavailable player or change earlier intake rules', () => {
    const before = beforeBreak();
    const view = readPendingPlayedLeague(before)!;
    const held = advanceCareerPlayedLeague(before, clubs, { kind: 'senior-availability', fixture: view.nextOwn!.id, deferred: true });
    const prior = { ...before };
    delete prior.nationsLeagueRecovery;
    for (const c of [held, prior]) {
      const next = reload(advanceCareerPlayedLeague(c, clubs, { kind: 'round' }));
      expect(next.pendingPlayedLeague!.ledger.dutyReturns).toBeUndefined();
      expect(next.pendingPlayedLeague!.ledger.rounds[5].appearance).toEqual({ onAt: 1, offAt: 91 });
    }
  });
});
