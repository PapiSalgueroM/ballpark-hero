import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_SCORING_V1, championshipRatings, championshipRates } from '@/lib/soccerCareerChampionshipStrength';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { readChampionshipPromotion } from '@/lib/soccerCareerLeagueWorld';
import { playedLeagueView, PLAYED_PREMIER_SCORING_2026_V2 } from '@/lib/soccerCareerPlayedLeague';
import { PLAYED_PREMIER_BOOK_V1 } from '@/lib/soccerCareerPlayedLeagueBook';
import { PREMIER_STRENGTH_V1 } from '@/lib/soccerCareerPremierStrength';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

afterEach(cleanup);

function seeded<T>(seed: number, run: () => T): T {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return run(); } finally { random.mockRestore(); clock.mockRestore(); }
}

const club = 'Middlesbrough';
function sign(index: number) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => initCareer('Alex ' + index, 'England', 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === club)!));
  return Object.assign(signed, {
    championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026, playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedPremierStrength: PREMIER_STRENGTH_V1, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION,
  });
}

function reload(c: CareerState): CareerState {
  const save = parseSoccerCareerSave(serializeSoccerCareerSave(c, 1));
  if (!isSoccerCareerSave(save)) throw Error('Invalid career on reload');
  return save as CareerState;
}

const open = (signed: CareerState) => seeded(1388345438, () => advanceProSeason(signed, clubs, true, false, false, true));
const view = (c: CareerState) => readPendingPlayedLeague(c)!;

it('uses the current division and leaves earlier promotion rules and fast seasons intact', () => {
  const signed: CareerState = sign(6);
  const before = JSON.stringify(signed);
  const legacy = { ...signed };
  delete legacy.championshipPromotionRules;
  expect(careerPlayedDivision(legacy, clubs)).toBeNull();
  expect(open(legacy).pendingPlayedLeague).toBeUndefined();
  expect(careerPlayedDivision({ ...signed, matchFixBanned: 2 }, clubs)).toBeNull();
  expect(careerPlayedDivision({ ...signed, currentLeague: 'Premier League' }, clubs)).toBe('Championship');
  const fast = seeded(1388345438, () => advanceProSeason(signed, clubs, true));
  expect(fast.pendingPlayedLeague).toBeUndefined();
  expect(fast.seasons.at(-1)!.playedLeague).toBeUndefined();
  expect(JSON.stringify(signed)).toEqual(before);
});

it.each([
  [6, 2, true, 'Automatic promotion'],
  [27, 4, true, 'semifinals'],
  [11, 4, false, 'semifinals'],
  [7, 8, false, 'travel for your opening'],
  [1, 24, false, 'stays in the Championship'],
] as const)('settles career %i from the actual 46 rounds, with a finish of %i', (seed, place, promoted, summary) => {
  let current = reload(open(sign(seed)));
  expect(view(current)).toMatchObject({ league: 'Championship', totalRounds: 46, promotionPlaces: 2, relegationPlaces: 0 });
  expect(view(current).book).toBeUndefined();
  expect(view(current).clubEstimates).toBeUndefined();
  expect(view(current).preparation).toBeUndefined();
  const game = render(<PlayedLeagueSeason view={view(current)} disabled={false} onLive={() => {}} />);
  const first = view(current).nextOwn!;
  const started = reload(advanceCareerPlayedLeague(current, clubs, { kind: 'kickoff', fixture: first.id }));
  expect(view(started).live!.fixture).toBe(first.id);
  current = started;
  for (let n = 0; n < 2 && view(current).live!.stop; n++) {
    const stop = view(current).live!.stop!;
    current = reload(advanceCareerPlayedLeague(current, clubs, { kind: 'match-call', id: stop.id, choice: 'fast' }));
  }
  current = reload(advanceCareerPlayedLeague(current, clubs, { kind: 'whistle', fixture: first.id }));
  game.rerender(<PlayedLeagueSeason view={view(current)} disabled={false} />);
  const race = screen.getByRole('region', { name: 'Promotion race' });
  expect(race).toHaveTextContent('45 matches left');
  expect(race).not.toHaveTextContent(club);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.getByText(/No clubs drop below/)).toBeVisible();
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(25);
  fireEvent.click(screen.getByRole('button', { name: 'Matchday' }));
  for (let n = 0; n < 12; n++) {
    const v = view(current);
    if (v.state === 'finished') break;
    current = reload(advanceCareerPlayedLeague(current, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' }));
  }
  const final = view(current);
  expect(final.state).toBe('finished');
  expect(final.ownPlace).toBe(place);
  expect(final.table.every(row => row.played === 46)).toBe(true);
  game.rerender(<PlayedLeagueSeason view={final} disabled={false} />);
  expect(game.container.querySelector('[data-championship-finish]')).toHaveTextContent(summary);
  const done = reload(seeded(44, () => advanceCareerPlayedLeague(current, clubs, { kind: 'finish' })));
  expect(advanceCareerPlayedLeague(done, clubs, { kind: 'finish' })).toBe(done);
  const row = done.seasons.at(-1)!;
  expect(playedLeagueView(readCareerPlayedLeague(row)!)).toEqual(final);
  const bracket = readChampionshipPromotion(row)!;
  const order = final.table.map(r => r.club);
  expect(bracket.automatic).toEqual(order.slice(0, 2));
  expect(bracket.seeds).toEqual(order.slice(2, 8));
  const winner = bracket.playoffs.ties.at(-1)!.winner!;
  const next = done.leagueWorld!.leagues;
  expect(next['Premier League']).toHaveLength(20);
  expect(next.Championship).toHaveLength(24);
  expect(new Set([...next['Premier League'], ...next.Championship]).size).toBe(44);
  for (const name of [...bracket.automatic, winner]) expect(next['Premier League']).toContain(name);
  expect(next['Premier League'].includes(club)).toBe(promoted);
  expect(careerPlayedDivision({ ...done, currentClub: club, phase: 'playing' }, clubs)).toBe(promoted ? 'Premier League' : 'Championship');
}, 90000);

it('keeps the Championship shot model pinned to the opening match ledger', () => {
  const signed = sign(1);
  const prior = reload(open(signed));
  const career = reload(open({ ...signed, englishMatchStats: 1 }));
  expect(view(career).nextOwn!.id).toBe(view(prior).nextOwn!.id);
  const fixture = view(career).nextOwn!.id;
  const kickoff = (c: CareerState) => reload(advanceCareerPlayedLeague(c, clubs, { kind: 'kickoff', fixture }));
  const live = kickoff(career);
  const old = kickoff(prior);
  expect(view(live).live!.englishShots).toBe('championship-1');
  expect(view(old).live!.englishShots).toBeUndefined();
  expect(view(live).live!.stop).toEqual(view(old).live!.stop);
  expect(view(live).live!.goals).toEqual(view(old).live!.goals);

  const changed = structuredClone(live);
  delete changed.pendingPlayedLeague!.ledger.englishShots;
  expect(readPendingPlayedLeague(changed)).toBeNull();
  expect(view(live).live!.englishShots).toBe('championship-1');
});

it('uses the previous English division, goal difference and a reproducible season for every club', () => {
  const ratings = (gd: number, seed = 3, relegated: string[] = []) => championshipRatings(
    [club, 'West Ham', 'Cardiff City'], 2028, seed, relegated, [{ club, played: 46, goalDifference: gd }]);
  expect(ratings(24)[0].strength).toBeGreaterThan(ratings(-24)[0].strength);
  expect(ratings(24)).toEqual(ratings(24));
  expect(ratings(24, 4)).not.toEqual(ratings(24));
  const compare = (name: string, down: string[]) => championshipRatings([name], 2045, 9, down, [])[0].strength;
  expect(compare(club, [club])).toBeGreaterThan(compare(club, []));
  const average = (name: string) => Array.from({ length: 200 }, (_, i) =>
    championshipRatings([name], 2028, i, [], [])[0].strength).reduce((sum, v) => sum + v, 0) / 200;
  expect(average('West Ham')).toBeGreaterThan(average('Cardiff City'));
  expect(average('Middlesbrough')).toBeGreaterThan(average('Blackburn Rovers'));
  expect(championshipRates(0, false)).toEqual([1.385, 1.113]);
  expect(championshipRates(-9, true)).toEqual(championshipRates(9, true).reverse());
  for (let edge = -18; edge <= 18; edge++) {
    const [home, away] = championshipRates(edge, false);
    expect(home + away).toBeCloseTo(2.498);
    expect(Math.min(home, away)).toBeGreaterThan(0.12);
  }
});

it('keeps the Championship edition and its strength table through kickoff, reload, promotion and the season archive', () => {
  const signed = sign(6);
  const old = reload(open({ ...signed, englishMatchStats: 1 }));
  let s = reload(open({ ...signed, englishMatchStats: 1, playedChampionshipScoring: CHAMPIONSHIP_SCORING_V1 }));
  const ledger = s.pendingPlayedLeague!.ledger;
  expect(ledger.championshipScoring).toBe(CHAMPIONSHIP_SCORING_V1);
  expect(new Set(ledger.members.map(m => m.strength)).size).toBeGreaterThan(5);
  expect(new Set(old.pendingPlayedLeague!.ledger.members.map(m => m.strength))).toEqual(new Set([51]));
  expect(old.pendingPlayedLeague!.ledger.championshipScoring).toBeUndefined();
  expect(ledger.edition).not.toEqual(old.pendingPlayedLeague!.ledger.edition);
  const fixture = view(s).nextOwn!.id;
  s = reload(advanceCareerPlayedLeague(s, clubs, { kind: 'kickoff', fixture }));
  expect(view(s).live?.englishShots).toBe('championship-1');
  const forged = structuredClone(s);
  delete forged.pendingPlayedLeague!.ledger.championshipScoring;
  expect(readPendingPlayedLeague(forged)).toBeNull();
  const changed = structuredClone(s);
  changed.pendingPlayedLeague!.ledger.members[0].strength++;
  expect(readPendingPlayedLeague(changed)).toBeNull();
  for (let i = 0; i < 2 && view(s).live?.stop; i++) {
    const stop = view(s).live!.stop!;
    s = reload(advanceCareerPlayedLeague(s, clubs, { kind: 'match-call', id: stop.id, choice: 'fast' }));
  }
  s = reload(advanceCareerPlayedLeague(s, clubs, { kind: 'whistle', fixture }));
  for (let i = 0; i < 12 && view(s).state !== 'finished'; i++) {
    const v = view(s);
    s = reload(advanceCareerPlayedLeague(s, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' }));
  }
  const final = view(s);
  expect(final.state).toBe('finished');
  const done = reload(seeded(44, () => advanceCareerPlayedLeague(s, clubs, { kind: 'finish' })));
  const row = done.seasons.at(-1)!;
  const archived = readCareerPlayedLeague(row)!;
  expect(archived.members).toEqual(ledger.members);
  expect(playedLeagueView(archived)).toEqual(final);
  expect(readChampionshipPromotion(row)?.automatic).toEqual(final.table.slice(0, 2).map(r => r.club));
});
