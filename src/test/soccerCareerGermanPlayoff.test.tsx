import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, survivalMatchView,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import type { DomesticAction } from '@/lib/soccerCareerDomesticFinal';
import { readPokalPlayer, savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { playedLeagueView, readPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { DomesticFinalMatch } from '@/components/soccer-career/DomesticFinalMatch';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function seeded<T>(value: number, run: () => T): T {
  const original = Math.random;
  Math.random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
  try { return run(); } finally { Math.random = original; }
}

function reload(career: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save rejected after a playoff decision');
  return saved as CareerState;
}

function closingDay(year: 2020 | 2021 | 2022, withCup = false) {
  vi.spyOn(Date, 'now').mockReturnValue(1791658800000);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const [name, team, rating] = year === 2020 ? ['Jo Fields 37', 'Werder Bremen', 67] as const
    : year === 2021 ? ['Jo Fields 51', 'Hertha Berlin', 81] as const : ['Jo Fields', 'Hertha Berlin', 81] as const;
  const youth = seeded(2311597295, () => initCareer(name, 'Germany', 'ST', year < 2022 ? '2015-19' : '2020-24',
    stats, rating, year - 2, clubs, null, 88, null, null, team));
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === team)!));
  let state = seeded(1388345439, () => advanceProSeason({ ...signed, historicalLeagueFields: 1,
    historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2, ...(withCup && { historicalPokalPlayer: 1 as const }) },
  clubs, true, false, false, true));
  for (let n = 0; n < 70; n++) {
    const v = readPendingPlayedLeague(state)!;
    if (v.state === 'finished') {
      expect(v.ownPlace).toBe(16);
      expect(v.germanPlayoff).toBeUndefined();
      expect(v.survivalOffer).toBeDefined();
      return reload(state);
    }
    expect(v.survivalOffer).toBeUndefined();
    state = advanceCareerPlayedLeague(state, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  throw Error('League did not finish');
}

function act(c: CareerState, action: DomesticAction) {
  const step = { kind: 'german-playoff', action } as const;
  const next = seeded(613, () => advanceCareerPlayedLeague(c, clubs, step));
  expect(next).not.toBe(c);
  const resumed = reload(next);
  expect(advanceCareerPlayedLeague(resumed, clubs, step)).toBe(resumed);
  expect(advanceCareerPlayedLeague(resumed, clubs, { kind: 'finish' })).toBe(resumed);
  return resumed;
}

function begin(day: CareerState) {
  return act(day, { kind: 'cup-start', fixture: readPendingPlayedLeague(day)!.survivalOffer!.fixture });
}

function call(s: CareerState, choice: 'fast' | 'support' = 'fast') {
  return act(s, { kind: 'cup-call', id: survivalMatchView(s)!.match.stop!.id, choice });
}

function confirm(s: CareerState) {
  return act(s, { kind: 'cup-confirm', fixture: survivalMatchView(s)!.match.fixture });
}

function returnLeg(day: CareerState) {
  return confirm(call(call(begin(day))));
}

it('explains which tie will be simulated when two closing fixtures are available', () => {
  const view = readPendingPlayedLeague(closingDay(2021))!;
  const ui = render(<PlayedLeagueSeason view={view} disabled={false} />);
  expect(screen.queryByText(/Pick one to play/)).toBeNull();
  const europeanFinal = {
    started: false, date: '31 May 2025', venue: 'Allianz Arena, Munich',
    game: { v: 1 as const, fixture: 'preview', year: 2024, club: view.club, cup: 'Champions League',
      opponent: 'Manchester City', position: 'ST', gap: 0, goalShare: .2, assistShare: .1, calls: [] },
  };
  ui.rerender(<PlayedLeagueSeason view={{ ...view, year: 2024, europeanFinal }} disabled={false} />);
  const warning = screen.getByText(/Pick one to play/);
  expect(warning).toHaveTextContent('we’ll sim the Champions League final');
  expect(warning).toHaveTextContent('we’ll sim both playoff legs');
});

it('offers a match without revealing the result and locks the tie across restarts', () => {
  const day = closingDay(2020);
  const view = readPendingPlayedLeague(day)!;
  const open = vi.fn();
  const ui = render(<PlayedLeagueSeason view={view} disabled={false} onSurvival={open} />);
  expect(screen.getByRole('region', { name: 'Relegation playoff' })).toHaveTextContent('Away goals count.');
  fireEvent.click(screen.getByRole('button', { name: 'Play the first leg' }));
  expect(open).toHaveBeenCalledWith(view.survivalOffer!.fixture);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.queryByText(/Aggregate/)).toBeNull();
  const started = begin(day);
  const id = survivalMatchView(started)!.match.fixture;
  const stale = { kind: 'german-playoff', action: { kind: 'cup-confirm', fixture: id } } as const;
  expect(advanceCareerPlayedLeague(started, clubs, stale)).toBe(started);
  expect(advanceCareerPlayedLeague(started, clubs, { kind: 'cup-call', id: id + '-duel-0', choice: 'fast' })).toBe(started);
  const away = confirm(call(call(started)));
  const v = survivalMatchView(away)!;
  expect(v.match.home).toBe(false);
  expect(v.playoff.firstLeg).toEqual([1, 2]);
  ui.rerender(<DomesticFinalMatch view={v} club={view.club} disabled onAction={vi.fn()} />);
  expect(screen.getByText(/Aggregate/)).toHaveTextContent('Holstein Kiel 2-1 Werder Bremen');
  expect(advanceCareerPlayedLeague(away, clubs, stale)).toBe(away);
  const broken = reload(away);
  broken.pendingPlayedLeague!.survivalLive!.home[0] = 'support';
  expect(readPendingPlayedLeague(broken)).toBeNull();
  expect(survivalMatchView(broken)).toBeNull();
  const suspended = { ...day, pendingSuspensionMatches: (day.pendingPlayedLeague!.season.suspensionMatches ?? 0) + 1 };
  expect(readPendingPlayedLeague(suspended)?.survivalOffer).toBeUndefined();
  expect(advanceCareerPlayedLeague(suspended, clubs, { kind: 'german-playoff', action: { kind: 'cup-start', fixture: id } })).toBe(suspended);
});

it('settles the 2020-21 tie on away goals without altering a single regular fixture', () => {
  const day = closingDay(2020);
  const auto = seeded(613, () => advanceCareerPlayedLeague(day, clubs, { kind: 'finish' })).seasons.at(-1)!;
  const decided = call(call(returnLeg(day)));
  const v = survivalMatchView(decided)!;
  expect(v.extraNeeded).toBe(false);
  expect(v.playoff.verdict).toBe('You stay up on away goals.');
  expect(advanceCareerPlayedLeague(decided, clubs,
    { kind: 'german-playoff', action: { kind: 'cup-extra', fixture: v.match.fixture } })).toBe(decided);
  const record = confirm(decided).seasons.at(-1)!;
  const ledger = readCareerPlayedLeague(record)!;
  const review = playedLeagueView(ledger)!;
  expect(ledger.rounds).toEqual(auto.playedLeague!.rounds);
  expect(record.cupRun).toEqual(auto.cupRun);
  expect(record.clubCupRun).toEqual(auto.clubCupRun);
  expect(review.germanPlayoff).toEqual(playedLeagueView(auto.playedLeague!)!.germanPlayoff);
  expect(review.germanPlayoff).toMatchObject({ aggregate: [4, 4], awayGoals: true, winner: 'Werder Bremen' });
  expect(record.leagueApps).toBe(auto.leagueApps);
  expect(record.apps).toBe(auto.apps + 2);
  expect(record.goals).toBe(auto.goals + 3);
  expect(readCareerPlayedLeague({ ...record, apps: review.stats.apps + 1 })).toBeNull();
  const edited = structuredClone(ledger);
  edited.germanSurvival!.away![1] = 'commit';
  expect(readPlayedLeague(edited)).toBeNull();
  expect(readPlayedLeague({ ...ledger, germanSurvival: undefined })).toBeNull();
  render(<PlayedLeagueSeason view={review} disabled={false} readOnly />);
  expect(screen.getByText('Your playoff stats')).toBeVisible();
  expect(screen.queryByText(/Both legs are simulated/)).toBeNull();
});

it('counts both Werder Bremen playoff legs separately from its recorded cup games', () => {
  const day = closingDay(2020, true);
  const auto = seeded(613, () => advanceCareerPlayedLeague(day, clubs, { kind: 'finish' })).seasons.at(-1)!;
  const played = reload(confirm(call(call(returnLeg(day)))));
  const row = played.seasons.at(-1)!;
  const cup = savedSeasonCompetitions(played, row).find(q => q.id === 'domestic')!;
  expect(readPokalPlayer(row)).not.toBeNull();
  expect(readPokalPlayer(row)).toEqual(readPokalPlayer(auto));
  expect(row.cupRun).toEqual(auto.cupRun);
  expect(row.apps).toBe(row.leagueApps + cup.pokalTotals!.apps + row.pokalPlayer!.europe.length + 2);
  expect(row.apps).toBe(auto.apps + 2);
  expect(row.goals).toBe(auto.goals + 3);
});

it('requires extra time and a shootout in 2021-22 without counting kicks as goals', () => {
  const day = closingDay(2021);
  const state = call(call(returnLeg(day)));
  const v = survivalMatchView(state)!;
  const fixture = v.match.fixture;
  expect(v.extraNeeded).toBe(true);
  const premature = { kind: 'german-playoff', action: { kind: 'cup-kick', fixture, aim: 'left' } } as const;
  expect(advanceCareerPlayedLeague(state, clubs, premature)).toBe(state);
  const more = act(state, { kind: 'cup-extra', fixture });
  const et = survivalMatchView(more)!;
  expect(et.match.goals.filter(g => g.minute <= 90)).toEqual(v.match.goals);
  expect(et.match.stop!.minute).toBeGreaterThan(90);
  const kicks = call(more);
  expect(survivalMatchView(kicks)!.duel).toBeDefined();
  const season = confirm(act(kicks, { kind: 'cup-kick', fixture, aim: 'centre' })).seasons.at(-1)!;
  const review = playedLeagueView(readCareerPlayedLeague(season)!)!;
  const record = review.survival!;
  expect(record.tie).toMatchObject({ awayGoals: false, extraTime: true, shootout: [4, 2], winner: 'Hamburg' });
  expect(record.totals).toMatchObject({ apps: 2, goals: 1, assists: 1 });
  expect(record.marks.map(m => m.minutes)).toEqual([90, 120]);
  render(<PlayedLeagueSeason view={review} disabled={false} readOnly />);
  fireEvent.click(screen.getByText('Review the shootout'));
  const list = screen.getByRole('list', { name: 'Shootout kicks' });
  expect(list).toHaveTextContent('Your kick');
  expect(list.querySelectorAll('li')).toHaveLength(record.shootout!.kicks.length);
  expect([...record.shootout!.kicks].filter(k => k === '1')).toHaveLength(6);
});

it('lets a first-leg assist turn relegation into survival on penalties in 2022-23', () => {
  const day = closingDay(2022);
  const half = call(begin(day));
  const runSecondLeg = (first: CareerState) => call(call(confirm(first)));
  const original = confirm(runSecondLeg(call(half))).seasons.at(-1)!;
  const comeback = runSecondLeg(call(half, 'support'));
  const fixture = survivalMatchView(comeback)!.match.fixture;
  const kicks = call(act(comeback, { kind: 'cup-extra', fixture }));
  const changed = confirm(act(kicks, { kind: 'cup-kick', fixture, aim: 'centre' })).seasons.at(-1)!;
  const first = playedLeagueView(readCareerPlayedLeague(original)!)!;
  const second = playedLeagueView(readCareerPlayedLeague(changed)!)!;
  expect(first.germanPlayoff).toMatchObject({ winner: 'Hamburg', leg1: [1, 0], extraTime: false });
  expect(second.germanPlayoff).toMatchObject({ winner: 'Hertha Berlin', leg1: [2, 0], shootout: [2, 4] });
  expect(second.table).toEqual(first.table);
  expect(changed.cupRun).toEqual(original.cupRun);
  expect(changed.assists).toBe(original.assists + 1);
  expect(changed.goals).toBe(original.goals);
  expect(changed.apps).toBe(original.apps);
});
