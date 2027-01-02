import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  careerFixtureCoverage, careerRoundPairs, customBoardPreview, engineRegistrations, ensureAllEraRosters,
  loadCareer, playNextEntry, restoreEngineRegistrations, roundPairs, startCareer, trimCareer,
  type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { italianCalendar } from '@/lib/clubManagerItalianCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { keyedRng } from '@/lib/keyedRng';

const initial = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
// The two simulated draws compare the next roll, never the call history.
beforeEach(() => {
  const now = Date.now, random = Math.random;
  Date.now = () => Date.UTC(2026, 7, 1);
  Math.random = keyedRng('Serie A calendar');
  return () => {
    Date.now = now;
    Math.random = random;
  };
});
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(initial);
  vi.restoreAllMocks();
});
const milan = 'AC Milan';
const open = (club: string, year: number, archive = true, custom?: CustomClubSpec) =>
  startCareer(club, 'era' + year, custom, undefined, undefined, undefined,
    archive ? CAREER_RULES : { ...CAREER_RULES, historicalItalianCalendar: undefined });
const reload = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;
function advance(state: CareerState, week: number) {
  while (state.week < week) {
    const next = playNextEntry(state, { skipHalftime: true }).state;
    expect(next.week).toBeGreaterThan(state.week);
    state = next;
  }
  return reload(state);
}
function pending(s: CareerState, club = milan): CareerState {
  const offer = { club, league: 'seriea' + s.startYear, tier: 1 as const, season: 1, week: s.week,
    matchesLeft: 0, roll: 0, status: 'accepted' as const };
  return { ...s, jobHunt: { open: offer, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } };
}

it.each([
  [2005, 'Ascoli', milan, '28 Aug 2005', milan, 'Roma'],
  [2010, milan, 'Lecce', '29 Aug 2010', 'Udinese', milan],
  [2015, 'Fiorentina', milan, '23 Aug 2015', milan, 'Roma'],
  [2020, milan, 'Bologna', '21 Sep 2020', 'Atalanta', milan],
] as const)('loads the opening and closing fixtures in %i and every directed pairing once', (year, home, away, date, lastHome, lastAway) => {
  const s = reload(open(milan, year));
  const dates = italianCalendar.games(s)!;
  expect(dates[0]).toEqual({ home, away, date });
  expect(dates[37]).toMatchObject({ home: lastHome, away: lastAway });
  const pairs = dates.flatMap((_, i) => careerRoundPairs(s, i).map(pair => pair.join('|')));
  expect(new Set(pairs).size).toBe(380);
  expect(careerFixtureCoverage(s)?.sources[1].url).toContain('/I1.csv');
  expect(s.italianAwayCup).toBeUndefined();
  expect(s.spanishAwayCup?.nation).toBe('spain');
  if (year === 2020) expect(dates.filter(g => [g.home, g.away].includes('Verona'))).toHaveLength(2);
  expect(italianCalendar.games({ ...s, season: 2 })).toBeNull();
  expect(reload({ ...s, season: 2 })).toBeNull();
});

it('keeps a postponed game in its original round and opens the simulated date without advancing', () => {
  const s = open('Atalanta', 2020);
  const raw = JSON.stringify(s);
  const simulate = vi.fn();
  render(<CalendarScreen career={s} onSimTo={simulate} onSetTraining={vi.fn()} />);
  fireEvent.click(screen.getByText('Serie A schedule · 38 rounds'));
  const list = within(screen.getByRole('list', { name: 'Serie A matchdays' }));
  const games = list.getAllByRole('button');
  expect(games[0].textContent).toContain('30 Sep 2020');
  expect(games[1].textContent).toContain('26 Sep 2020');
  fireEvent.click(games[0]);
  expect(screen.getByTestId('cm-calendar-day').textContent).toContain('Lazio');
  expect(simulate).not.toHaveBeenCalled();
  expect(JSON.stringify(s)).toBe(raw);
});

it('keeps every 2005 score when changing Italian jobs without a head-to-head tiebreak', () => {
  const s = pending(advance(open('Inter Milan', 2005), 13));
  const offer = germanOfferRecord(s, milan)!;
  expect(offer.league).toBe('Serie A');
  expect(offer.cupName).toBe('Coppa Italia');
  expect(Object.keys(s.pairResults!.seriea2005).length).toBe(10 * offer.games);
  const moved = reload(joinClubNow(s)!);
  expect(moved.table).toEqual(s.table);
  expect(moved.pairResults).toEqual(s.pairResults);
  expect(moved.domesticCupScorers).toEqual(s.domesticCupScorers);
  expect(moved.careerStats.played).toEqual(s.careerStats.played);
});

it('keeps the original team and all 38 rounds when a manager leaves a custom Italian club', () => {
  const custom: CustomClubSpec = { name: 'Porto Lago', leagueId: 'seriea2010', stadium: 'Park', replacedClub: '',
    budgetTier: 'mid', identity: 'balanced', crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'PL' } };
  custom.replacedClub = customBoardPreview(custom, 'era2010').replaced!;
  const s = pending(advance(open(custom.name, 2010, true, custom), 10));
  expect(germanOfferRecord(s, milan)?.restoredClub).toBe(custom.replacedClub);
  const moved = reload(joinClubNow(s)!);
  expect(moved.customClub).toBeUndefined();
  for (let i = 0; i < 38; i++) {
    expect(careerRoundPairs(moved, i)).toEqual(careerRoundPairs(s, i).map(pair =>
      pair.map(t => t === custom.name ? custom.replacedClub : t)));
  }
});

it('rejects conflicting markers, lost scores, damaged credit records and mixed national cups', () => {
  const s = pending(advance(open('Real Madrid', 2010), 15));
  expect(reload({ ...s, historicalItalianCalendar: 1 })).toBeNull();
  expect(reload({ ...s, italianAwayCup: undefined })).toBeNull();
  const bad = [
    (c: CareerState) => { const ledger = c.pairResults!.seriea2010; delete ledger[Object.keys(ledger)[0]]; },
    (c: CareerState) => { c.world!.seriea2010.table[0].pts++; },
    (c: CareerState) => { delete c.world!.seriea2010.recordedBook; },
    (c: CareerState) => { c.italianAwayCup!.bracket[0].home = 'Barcelona'; },
    (c: CareerState) => { c.italianAwayCup!.scorers!.unresolved++; },
  ];
  for (const mutate of bad) {
    const state = reload(s);
    mutate(state);
    const raw = JSON.stringify(state);
    expect(germanOfferRecord(state, milan)).toBeNull();
    expect(joinClubNow(state)).toBeNull();
    expect(JSON.stringify(state)).toBe(raw);
  }
});

it('keeps old draws and isolates Italian score draws from the manager in Spain', () => {
  const old = reload(open(milan, 2010, false));
  expect(italianCalendar.games(old)).toBeNull();
  expect(careerRoundPairs(old, 0)).toEqual(roundPairs(old.leagueClubs, 0, !!old.balancedFixtures));
  const play = (archive: boolean) => {
    restoreEngineRegistrations(initial);
    Math.random = keyedRng('Separate Serie A draw');
    // Vary only the Italian draw. Both Spanish saves use the original round-based dates.
    const rules = { ...CAREER_RULES, spanishStartDates: undefined };
    const s = advance(startCareer('Real Madrid', 'era2010', undefined, undefined, undefined, undefined,
      archive ? rules : { ...rules, historicalItalianCalendar: undefined }), 13);
    return { s, next: Math.random() };
  };
  const before = play(false), after = play(true);
  expect(before.s.italianAwayCup).toBeUndefined();
  expect(germanOfferRecord(before.s, milan)).toBeUndefined();
  expect(after.s.pairResults!.seriea2010).not.toEqual(before.s.pairResults!.seriea2010);
  expect(after.s.table).toEqual(before.s.table);
  expect(after.s.cupBracket).toEqual(before.s.cupBracket);
  expect(after.next).toBe(before.next);
});
