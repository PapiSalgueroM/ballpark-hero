import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs,
  initCareer, pokalMatchView, readPendingPlayedLeague, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave, isSoccerCareerSave } from '@/lib/soccerCareerSave';
import { pokalOpening, pokalDateText } from '@/lib/soccerCareerPokalCalendar';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { PokalMatch } from '@/components/soccer-career/PokalMatch';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function restore(c: CareerState) {
  const bytes = serializeSoccerCareerSave(c, 1);
  const game = parseSoccerCareerSave(bytes);
  if (!isSoccerCareerSave(game)) throw Error('Cannot resume this career');
  return game as CareerState;
}

function begin(year: number, employer: string, offset = 0, ban = 0, dates = true, from?: 2022 | 'league-phase', position: 'ST' | 'GK' = 'ST') {
  const seed = (n: number) => vi.spyOn(Math, 'random').mockImplementation(() =>
    ((n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296));
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  vi.spyOn(Date, 'now').mockReturnValue(1639145249445);
  seed(2311597295);
  const youth = initCareer('Jo Fields', 'Germany', position, '2020-24', stats, 81, year - 2, clubs,
    null, 88, null, null, employer);
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  seed(12310);
  const signed = acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === employer)!);
  seed(1388345438 + offset);
  return restore(advanceProSeason({ ...signed, historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1,
    europeanAccess: 2, historicalPokalPlayer: 1, historicalPokalKicks: 1, historicalPokalExtraTime: 1,
    historicalPokalPlay: 1, ...(dates && { historicalPokalCalendar: 1 as const }),
    ...(from && { historicalPokalFrom: 2022 as const }),
    ...(from === 'league-phase' && { germanLeaguePhaseCalendar: 1 as const }),
    ...(ban && { pendingSuspensionMatches: ban }) }, clubs, true, false, false, true));
}

const advance = (c: CareerState, action: PlayedCareerAction) => restore(advanceCareerPlayedLeague(c, clubs, action));

it.each([
  [2024, 'Stuttgart', 'Preußen Münster', '2024-08-27'],
  [2024, 'Leverkusen', 'Carl Zeiss Jena', '2024-08-28'],
  [2025, 'Stuttgart', 'Braunschweig', '2025-08-26'],
  [2025, 'Bayern Munich', 'Wehen Wiesbaden', '2025-08-27'],
] as const)('plays one full league game before the %i %s opener', (year, club, opponent, date) => {
  let c = begin(year, club);
  const v = readPendingPlayedLeague(c)!;
  expect(v.upcomingPokal).toEqual({ afterLeague: 1, date, opponent });
  expect(pokalMatchView(c)).toBeNull();
  const fixture = v.nextOwn!.id;
  c = advance(c, { kind: 'kickoff', fixture });
  for (let i = 0; i < 4; i++) {
    expect(pokalMatchView(c)).toBeNull();
    const game = readPendingPlayedLeague(c)!.live!;
    expect(game.fixture).toBe(fixture);
    if (!game.stop) break;
    c = advance(c, { kind: 'match-call', id: game.stop.id, choice: 'fast' });
  }
  c = advance(c, { kind: 'whistle', fixture });
  const ready = pokalMatchView(c)!;
  expect(ready).toMatchObject({ opponent, step: 'ready', opening: v.upcomingPokal });
  expect(readPendingPlayedLeague(c)!.roundsPlayed).toBe(1);
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'round' })).toBe(c);
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'whistle', fixture })).toBe(c);
  const ledger = c.pendingPlayedLeague!.ledger;
  c = advance(c, { kind: 'pokal', fixture: ready.fixture, step: 'sim' });
  expect(pokalMatchView(c)?.opening).toEqual(v.upcomingPokal);
  c = advance(c, { kind: 'pokal', fixture: ready.fixture, step: 'confirm' });
  expect(readPendingPlayedLeague(c)!.nextOwn!.round).toBe(2);
  expect(c.pendingPlayedLeague!.ledger).toEqual(ledger);
  expect(pokalMatchView(c)).toBeNull();
});

it('leaves existing careers and uncovered seasons alone', () => {
  const legacy = begin(2024, 'Stuttgart', 0, 0, false);
  expect(legacy.pendingPlayedLeague!.ledger.rounds).toHaveLength(0);
  expect(pokalMatchView(legacy)).toMatchObject({ opponent: 'Preußen Münster', step: 'ready' });
  expect(pokalMatchView(legacy)).not.toHaveProperty('opening');
  expect(pokalOpening(2023, 'Stuttgart', true)).toBeUndefined();
  expect(pokalOpening(2026, 'Stuttgart', false)).toBeUndefined();
  expect(pokalOpening(2024, 'Dresden', true)).toBeUndefined();
  expect(pokalMatchView(begin(2024, 'Bayern Munich'))?.opening).toEqual({
    date: '2024-08-16', opponent: 'Ulm', afterLeague: 0,
  });
});

it('selects the team after matchday one and never puts an injured striker on the pitch', () => {
  const c = advance(begin(2025, 'Bayern Munich', 7), { kind: 'next-decision' });
  const match = pokalMatchView(c)!;
  expect(match.role).toBe('injured');
  const result = advance(c, { kind: 'pokal', fixture: match.fixture, step: 'play' });
  expect(pokalMatchView(result)?.result?.appearance).toMatchObject({ role: 'injured', onAt: 0, offAt: 0 });
  const afterBan = advance(begin(2025, 'Stuttgart', 0, 1), { kind: 'next-decision' });
  expect(pokalMatchView(afterBan)?.role).toBe('starter');
  const servingBan = advance(begin(2025, 'Stuttgart', 0, 2), { kind: 'next-decision' });
  expect(pokalMatchView(servingBan)?.role).toBe('suspended');
});

it('announces the cup opponent and local date before the league start and keeps them after a reload', () => {
  const game = begin(2024, 'Stuttgart');
  const input = vi.fn();
  const league = render(<PlayedLeagueSeason view={readPendingPlayedLeague(game)!} disabled={false} onNextDecision={input} />);
  expect(screen.getByText('vs Preußen Münster')).toBeVisible();
  expect(screen.getByText('27 Aug 2024')).toHaveAttribute('datetime', '2024-08-27');
  fireEvent.click(screen.getByRole('button', { name: 'Play to next decision' }));
  expect(input).toHaveBeenCalledTimes(1);
  league.unmount();
  const cup = advance(game, { kind: 'next-decision' });
  render(<PokalMatch view={pokalMatchView(cup)!} disabled={false} onAction={input} />);
  expect(screen.getByText('27 Aug 2024')).toHaveAttribute('datetime', '2024-08-27');
  expect(screen.getByText('Preußen Münster')).toBeVisible();
});

it('reserves the Supercup weekend for a simulated entrant without moving an already late fixture', () => {
  const moved = pokalOpening(2024, 'Dortmund', true)!;
  expect(pokalDateText(moved)).toBe('28 Aug 2024 · Moved for the Supercup');
  expect(pokalOpening(2024, 'Dortmund', false)?.date).toBe('2024-08-17');
  expect(pokalOpening(2024, 'Leverkusen', true)).toEqual(pokalOpening(2024, 'Leverkusen', false));
});

it.each([
  [2022, 'Bayern Munich', 'FC Viktoria Köln', '2022-08-31', 4],
  [2022, 'Leipzig', 'Teutonia 05 Ottensen', '2022-08-30', 4],
  [2023, 'Bayern Munich', 'Preußen Münster', '2023-09-26', 5],
  [2023, 'Leipzig', 'Wehen Wiesbaden', '2023-09-27', 5],
] as const)('keeps each league kickoff before the %i %s opening cup tie', (year, club, opponent, date, slot) => {
  let c = begin(year, club, 0, 0, true, 2022);
  const expected = { opponent, date, afterLeague: slot };
  expect(readPendingPlayedLeague({ ...c, historicalPokalFrom: undefined })).toBeNull();
  for (let round = 1; round <= slot; round++) {
    const league = readPendingPlayedLeague(c)!;
    expect(league.upcomingPokal).toEqual(expected);
    expect(league.nextOwn!.round).toBe(round);
    expect(pokalMatchView(c)).toBeNull();
    const fixture = league.nextOwn!.id;
    c = advance(c, { kind: 'kickoff', fixture });
    for (let n = 0; n < 4; n++) {
      const live = readPendingPlayedLeague(c)!.live!;
      expect(live.fixture).toBe(fixture);
      expect(pokalMatchView(c)).toBeNull();
      if (!live.stop) break;
      c = advance(c, { kind: 'match-call', id: live.stop.id, choice: 'fast' });
    }
    c = advance(c, { kind: 'whistle', fixture });
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'whistle', fixture })).toBe(c);
    expect(c.pendingPlayedLeague!.ledger.rounds).toHaveLength(round);
  }
  const ready = pokalMatchView(c)!;
  expect(ready).toMatchObject({ step: 'ready', opening: expected });
  const ledger = c.pendingPlayedLeague!.ledger;
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'round' })).toBe(c);
  c = advance(c, { kind: 'pokal', fixture: ready.fixture, step: 'sim' });
  c = advance(c, { kind: 'pokal', fixture: ready.fixture, step: 'confirm' });
  expect(readPendingPlayedLeague(c)!.nextOwn!.round).toBe(slot + 1);
  expect(c.pendingPlayedLeague!.ledger).toEqual(ledger);
});

it('stops for a Leipzig keeper in game four, then opens the cup exactly once', () => {
  const opened = begin(2022, 'Leipzig', 0, 0, true, 2022, 'GK');
  const c = advance(opened, { kind: 'next-decision' });
  const v = readPendingPlayedLeague(c)!;
  expect(v.roundsPlayed).toBe(3);
  expect(v.defensePending).toMatchObject({ role: 'keeper', round: 4 });
  expect(pokalMatchView(c)).toBeNull();
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'next-decision' })).toBe(c);
  const choice = { kind: 'defense', id: v.defensePending!.id, choice: 'fast' } as const;
  const next = advance(c, choice);
  expect(pokalMatchView(next)).toMatchObject({ step: 'ready', opponent: 'Teutonia 05 Ottensen' });
  expect(advanceCareerPlayedLeague(next, clubs, choice)).toBe(next);
});

it('keeps old calendars, injuries and suspensions separate in August 2022', () => {
  expect(pokalMatchView(begin(2022, 'Bayern Munich'))?.opening).toBeUndefined();
  const injured = advance(begin(2022, 'Bayern Munich', 11, 0, true, 2022), { kind: 'next-decision' });
  expect(pokalMatchView(injured)?.role).toBe('injured');
  const played = advance(injured, { kind: 'pokal', fixture: pokalMatchView(injured)!.fixture, step: 'play' });
  expect(pokalMatchView(played)?.result?.appearance).toMatchObject({ onAt: 0, offAt: 0, goals: [], assists: [] });
  const banned = advance(begin(2022, 'Leipzig', 0, 5, true, 2022), { kind: 'next-decision' });
  expect(pokalMatchView(banned)?.role).toBe('suspended');
  const eligible = advance(begin(2022, 'Leipzig', 0, 4, true, 2022), { kind: 'next-decision' });
  expect(pokalMatchView(eligible)?.role).toBe('starter');
});

it('shows the actual matchday while counting down to a September tie', () => {
  let c = begin(2023, 'Bayern Munich', 0, 0, true, 2022);
  const props = { disabled: false, onNextDecision: vi.fn(), onAdvance: vi.fn() };
  const ui = render(<PlayedLeagueSeason {...props} view={readPendingPlayedLeague(c)!} />);
  for (let round = 1; round <= 5; round++) {
    if (round > 1) ui.rerender(<PlayedLeagueSeason {...props} view={readPendingPlayedLeague(c)!} />);
    const panel = screen.getByRole('region', { name: 'Next matchday' });
    const next = within(panel);
    expect(next.getByText('Matchday ' + round + ' · Bundesliga')).toBeVisible();
    expect(next.getByText(round < 5 ? 'DFB-Pokal after matchday 5' : 'Up next · DFB-Pokal')).toBeVisible();
    if (round > 1) {
      expect(panel).toContainElement(next.getByText('Full time · Matchday ' + (round - 1)));
    }
    const play = next.getByRole('button', { name: 'Play matchday' });
    expect(panel).toContainElement(play);
    expect(next.getByText('26 Sep 2023')).toHaveAttribute('datetime', '2023-09-26');
    expect(play).toBeEnabled();
    c = advance(c, { kind: 'round' });
  }
  expect(pokalMatchView(c)?.step).toBe('ready');
  expect(pokalDateText(pokalOpening(2022, 'Dortmund', false, 2022)!)).toBe('29 Jul 2022');
  expect(pokalDateText(pokalOpening(2022, 'Frankfurt', false, 2022)!)).toBe('1 Aug 2022');
});

function playUntilCup(c: CareerState) {
  for (let i = 0; i < 40; i++) {
    if (pokalMatchView(c)) return c;
    const v = readPendingPlayedLeague(c)!;
    c = advance(c, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : { kind: 'next-decision' });
  }
  throw new Error('Did not reach the next tie');
}

function simCup(c: CareerState) {
  const fixture = pokalMatchView(c)!.fixture;
  const result = advance(c, { kind: 'pokal', fixture, step: 'sim' });
  const back = advance(result, { kind: 'pokal', fixture, step: 'confirm' });
  expect(advanceCareerPlayedLeague(back, clubs, { kind: 'pokal', fixture, step: 'confirm' })).toBe(back);
  return back;
}

it.each([
  [2024, 1, 'Holstein Kiel', 27, 'Kaiserslautern'],
  [2025, 6, 'Saarbrücken', 30, 'Freiburg'],
] as const)('follows the %i calendar through all six ties and saves the next opponent', (year, offset, second, semi, semiOpponent) => {
  let c = begin(year, 'Bayern Munich', offset, 0, true, 'league-phase');
  expect(readPendingPlayedLeague({ ...c, germanLeaguePhaseCalendar: undefined })).toBeNull();
  const slots = [year === 2024 ? 0 : 1, 8, 12, 20, semi, 34];
  for (const [i, slot] of slots.entries()) {
    const upcoming = readPendingPlayedLeague(c)!.upcomingPokal;
    if (i === 1) expect(upcoming).toEqual({ round: 'Second round', opponent: second, afterLeague: 8 });
    if (i === 4) expect(upcoming).toEqual({ round: 'Semi-final', opponent: semiOpponent, afterLeague: semi });
    if (i > 0) expect(upcoming?.afterLeague).toBe(slot);
    const before = playUntilCup(c);
    const tie = pokalMatchView(before)!;
    expect(tie.step).toBe('ready');
    expect(before.pendingPlayedLeague!.ledger.rounds).toHaveLength(slot);
    if (i > 0) expect(upcoming).toEqual({ round: tie.round, opponent: tie.opponent, afterLeague: slot });
    expect(advanceCareerPlayedLeague(before, clubs, { kind: 'finish' })).toBe(before);
    c = simCup(before);
    expect(c.pendingPlayedLeague!.pokal!.calls[i].afterLeague).toBe(slot);
    expect(c.pendingPlayedLeague!.ledger.rounds).toHaveLength(slot);
  }
  expect(readPendingPlayedLeague(c)!.upcomingPokal).toBeUndefined();
  expect(readPendingPlayedLeague(c)!.state).toBe('finished');
});

it('keeps an existing 2024 season on round nine and rejects a new marker on reload', () => {
  const old = begin(2024, 'Bayern Munich', 1, 0, true, 2022);
  expect(readPendingPlayedLeague({ ...old, germanLeaguePhaseCalendar: 1 })).toBeNull();
  const ongoing = simCup(old);
  expect(readPendingPlayedLeague(ongoing)!.upcomingPokal).toBeUndefined();
  expect(ongoing.pendingPlayedLeague!.pokal!.calls[0]).not.toHaveProperty('afterLeague');
  expect(playUntilCup(ongoing).pendingPlayedLeague!.ledger.rounds).toHaveLength(9);
});

it('removes the countdown after an opening defeat and never exposes the next draw', () => {
  const out = simCup(begin(2024, 'Bayern Munich', 0, 0, true, 'league-phase'));
  expect(readPendingPlayedLeague(out)!.upcomingPokal).toBeUndefined();
  expect(pokalMatchView(out)).toBeNull();
});

it('checks the ban against matchday eight before the second round', () => {
  const second = (ban: number) => playUntilCup(simCup(begin(2024, 'Bayern Munich', 1, ban, true, 'league-phase')));
  expect(pokalMatchView(second(8))?.role).toBe('starter');
  const banned = second(9);
  expect(pokalMatchView(banned)?.role).toBe('suspended');
  const fixture = pokalMatchView(banned)!.fixture;
  const result = advance(banned, { kind: 'pokal', fixture, step: 'play' });
  expect(pokalMatchView(result)?.result?.appearance).toMatchObject({ role: 'suspended', onAt: 0, offAt: 0, goals: [], assists: [] });
});

it('shows the next simulated round instead of reusing the historical opening date', () => {
  const back = simCup(begin(2024, 'Bayern Munich', 1, 0, true, 'league-phase'));
  const input = vi.fn();
  render(<PlayedLeagueSeason view={readPendingPlayedLeague(back)!} disabled={false} onNextDecision={input} />);
  const panel = within(screen.getByRole('region', { name: 'Next matchday' }));
  expect(panel.getByText('Second round')).toBeVisible();
  expect(panel.getByText('vs Holstein Kiel')).toBeVisible();
  expect(panel.getByText('DFB-Pokal after matchday 8')).toBeVisible();
  expect(panel.queryByText('16 Aug 2024')).toBeNull();
  fireEvent.click(panel.getByRole('button', { name: 'Play to next decision' }));
  expect(input).toHaveBeenCalledTimes(1);
});
