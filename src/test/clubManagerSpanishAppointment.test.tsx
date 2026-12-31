import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { InboxCard } from '@/components/club-manager/InboxCard';
import JobHuntCard from '@/components/club-manager/JobHuntCard';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  applyForJob, customBoardPreview, engineRegistrations, ensureAllEraRosters, goldenBootTable,
  loadCareer, myLeagueMatchesLeft, playNextEntry, restoreEngineRegistrations, startCareer, trimCareer,
  type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

const old = engineRegistrations();
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
const name = 'Real Madrid';
let pending: string, afterCup: string;

function madridOffer(italianCalendar: 1 | undefined, playedCup = false) {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('Madrid offer'));
  try {
    let state = turnOnNoSack(startCareer('Barcelona', 'era2020', undefined, undefined, undefined, undefined,
      { ...CAREER_RULES, historicalItalianCalendar: italianCalendar }));
    // The 2020/21 cup now starts in late January. A missing winner only
    // tests a damaged bracket after the first ties have actually finished.
    while (myLeagueMatchesLeft(state) > 22 || (playedCup && !state.cupBracket![0].winner)) {
      const at = state.week;
      state = playNextEntry(state, { skipHalftime: true }).state;
      expect(state.week).toBeGreaterThan(at);
    }
    random.mockReturnValueOnce(.4).mockReturnValueOnce(.001);
    state = applyForJob(state, name)!;
    expect(state.jobHunt?.open?.status).toBe('pending');
    while (state.jobHunt?.open?.status === 'pending') state = playNextEntry(state, { skipHalftime: true }).state;
    expect(state.jobHunt?.open?.status).toBe('accepted');
    return JSON.stringify(trimCareer(state));
  } finally {
    random.mockRestore();
    restoreEngineRegistrations(old);
  }
}
beforeAll(async () => {
  await ensureAllEraRosters();
  pending = madridOffer(CAREER_RULES.historicalItalianCalendar);
});
beforeAll(() => {
  afterCup = madridOffer(CAREER_RULES.historicalItalianCalendar, true);
});
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Taking the job')); });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  restoreEngineRegistrations(old);
});

it('previews the same played standings and Copa in both places and keeps the prior player credits', () => {
  const state = loadCareer(pending)!;
  const original = JSON.stringify(state);
  const record = germanOfferRecord(state, name)!;
  const table = state.table.find(row => row.club === name)!;
  expect(record).toMatchObject({ league: 'La Liga', cupName: 'Copa del Rey', games: table.w + table.d + table.l, points: table.pts });
  const join = vi.fn(), answer = vi.fn();
  const ui = render(<JobHuntCard c={state} onApply={vi.fn()} onJoinNow={join} onJoinSummer={vi.fn()} />);
  const preview = () => screen.getByRole('region', { name: 'Season you’ll inherit' }).textContent;
  const first = preview();
  expect(first).toContain(record.points + ' pts from ' + record.games + ' games');
  expect(first).toContain('Copa del Rey · ' + record.cup);
  expect(record.player).toBeDefined();
  expect(first).toContain(record.player!.name);
  fireEvent.click(screen.getByRole('button', { name: /Join Real Madrid now/ }));
  expect(join).toHaveBeenCalledTimes(1);
  ui.rerender(<InboxCard career={state} onAnswer={answer} />);
  expect(preview()).toEqual(first);
  fireEvent.click(screen.getByRole('button', { name: /Join Real Madrid now/ }));
  expect(answer).toHaveBeenCalledTimes(1);
  const joined = reload(joinClubNow(state)!);
  expect(joined.clubName).toBe(name);
  expect(joined.handover?.played).toBe(record.games);
  expect(joined.table).toEqual(state.table);
  expect(joined.pairResults).toEqual(state.pairResults);
  expect(joined.domesticCupScorers).toEqual(state.domesticCupScorers);
  expect(joined.cupBracket).toEqual(state.cupBracket!.map(t => ({ ...t, mine: [t.home, t.away].includes(name) })));
  const race = (s: CareerState) => goldenBootTable(s, 600).map(p => [p.club, p.name, p.goals]);
  expect(race(joined)).toEqual(race(state));
  expect(joined.squad.find(p => p.name === record.player!.name)?.comp?.league?.goals).toBe(record.player!.goals);
  expect(JSON.stringify(state)).toEqual(original);
});

it('keeps the summer option but refuses to invent a missing score, an opponent or a cup result', () => {
  for (const change of [
    (s: CareerState) => { s.table[0].pts++; },
    (s: CareerState) => { const rows = s.pairResults!.laliga2020; delete rows[Object.keys(rows)[0]]; },
    (s: CareerState) => { const rows = s.pairResults!.laliga2020; rows['Real Madrid|Outside'] = rows[Object.keys(rows)[0]]; delete rows[Object.keys(rows)[0]]; },
    (s: CareerState) => { s.cupBracket![0].winner = null; },
  ]) {
    const s = loadCareer(afterCup)!;
    expect(s.cupBracket![0].winner).toBeTruthy();
    expect(germanOfferRecord(s, name)).toBeTruthy();
    change(s);
    const before = JSON.stringify(s);
    expect(germanOfferRecord(s, name)).toBeNull();
    const ui = render(<JobHuntCard c={s} onApply={vi.fn()} onJoinNow={vi.fn()} onJoinSummer={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Join Real Madrid now/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Join in the summer/ })).toBeTruthy();
    ui.rerender(<InboxCard career={s} onAnswer={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Join Real Madrid now/ })).toBeNull();
    expect(joinClubNow(s)).toBeNull();
    expect(JSON.stringify(s)).toEqual(before);
    ui.unmount();
  }
});

it('shows the returning club in the draw and leaves the old custom save untouched', () => {
  const custom: CustomClubSpec = { name: 'Rose Park', leagueId: 'laliga2005', stadium: 'Park', replacedClub: '',
    budgetTier: 'mid', identity: 'balanced', crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'RP' } };
  custom.replacedClub = customBoardPreview(custom, 'era2005').replaced!;
  let s = turnOnNoSack(startCareer(custom.name, 'era2005', custom, undefined, undefined, undefined, CAREER_RULES));
  s = reload(playNextEntry(s, { skipHalftime: true }).state);
  const tie = s.cupBracket!.find(t => t.mine)!;
  const club = tie.home === s.clubName ? tie.away : tie.home;
  const offer = germanOfferRecord(s, club)!;
  expect(offer.restoredClub).toBe(custom.replacedClub);
  expect(offer.cup).toContain(custom.replacedClub);
  const before = JSON.stringify(s);
  const open = { club, league: 'laliga2005', tier: 1 as const, season: 1, week: s.week,
    matchesLeft: 0, roll: 0, status: 'accepted' as const };
  const next = reload(joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } })!);
  expect(next.leagueClubs).toContain(custom.replacedClub);
  expect(next.leagueClubs).not.toContain(custom.name);
  expect(next.cupBracket!.find(t => t.mine)).toMatchObject({ home: tie.home === club ? club : custom.replacedClub,
    away: tie.away === club ? club : custom.replacedClub });
  expect(JSON.stringify(s)).toBe(before);
});

it('keeps generated careers and foreign offers on their existing route', () => {
  // Generate the pre-Serie A world using its original rules. Never strip
  // an active archive marker from a save that has already played that draw.
  const state = loadCareer(madridOffer(undefined))!;
  expect(state.historicalItalianWorld).toBeUndefined();
  expect(state.italianAwayCup).toBeUndefined();
  expect(germanOfferRecord(state, 'Juventus')).toBeUndefined();
  delete state.historicalSpanishCalendar;
  expect(germanOfferRecord(state, name)).toBeUndefined();
});

it('can preview Juventus in the same season when the Italian competition was recorded', () => {
  const state = loadCareer(pending)!;
  const league = state.world!.seriea2020;
  const points = league.table.find(t => t.club === 'Juventus')!.pts;
  expect(germanOfferRecord(state, 'Juventus')).toMatchObject({
    league: 'Serie A', cupName: 'Coppa Italia', games: league.round, points,
  });
  expect(germanOfferRecord(state, name)?.league).toBe('La Liga');
});
