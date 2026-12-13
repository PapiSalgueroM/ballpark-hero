import { beforeAll, expect, it, vi } from 'vitest';
import {
  acceptOffer, acceptRetirementSuggestion, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear,
  careerPlayedLeaguePreparation, declineRetirementSuggestion, FALLBACK_CLUBS, initCareer, manualRetire, playedLeagueOffer, readCareerPlayedLeagueView,
  readPendingPlayedLeague, repairCareer, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { PLAYED_LEAGUE_PREPARATION, PLAYED_LEAGUE_PREPARATION_V2, PLAYED_LEAGUE_PREPARATION_V3 } from '@/lib/soccerCareerMatchPreparation';
import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from '@/lib/soccerCareerPlayedLeagueBook';
import { PLAYED_CHAMPIONSHIP_2026, PLAYED_PREMIER_SCORING_2026_V2 } from '@/lib/soccerCareerPlayedLeague';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const clubs = FALLBACK_CLUBS;
const attributes = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
let finished: CareerState;
const withPreparation = 'with-preparation';

function seeded<T>(initial: number, run: () => T): T {
  let seed = initial;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return run(); }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function reload(state: CareerState): CareerState {
  return repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(state, 1)) as CareerState);
}

function sign(state: CareerState, clubName: string) {
  return acceptOffer(state, { club: clubs.find(row => row.name === clubName)!, contractYears: 3, wage: 33000, transferFee: 18 });
}

function open(state: CareerState, request: Parameters<typeof advanceProSeason>[5]) {
  return seeded(1388345438, () => advanceProSeason(state, clubs, true, false, false, request));
}

beforeAll(() => {
  const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'LB', '2020s', attributes,
    76, 2026, clubs, null, 88, null, null, 'Arsenal'));
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  const offer = offers.pendingOffers.find(row => row.club.name === 'Arsenal')!;
  const signed = seeded(12310, () => acceptOffer(offers, offer));
  let state: CareerState = seeded(2950290756, () => advanceProSeason({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
    playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2 }, clubs, true, false, false, true));
  for (let step = 0; step < 45; step++) {
    const view = readPendingPlayedLeague(state)!;
    if (view.state === 'finished') break;
    const cue = view.preparation?.current?.moment;
    let action: PlayedCareerAction = { kind: 'next-decision' };
    if (view.defensePending) action = { kind: 'defense', id: view.defensePending.id, choice: 'fast' };
    else if (view.pending) action = { kind: 'goal', id: view.pending.id, choice: 'fast' };
    else if (view.tiebreak) action = { kind: 'tiebreak', id: view.tiebreak.id };
    else if (view.preparation?.phase === 'choose' && !view.preparation.canSkip) action = { kind: 'prepare', choice: 'recover' };
    else if (cue && view.preparation?.phase === 'moment') action = { kind: 'preparation-decision', id: cue.id,
      choice: cue.situation === 'overlap' ? 'track-runner' : 'close-carrier' };
    const next = advanceCareerPlayedLeague(state, clubs, action);
    expect(next).not.toBe(state);
    state = next;
  }
  expect(readPendingPlayedLeague(state)).toMatchObject({ state: 'finished', roundsPlayed: 38 });
  finished = reload(seeded(19, () => advanceCareerPlayedLeague(state, clubs, { kind: 'finish' })));
});

it.each(['Arsenal', 'Chelsea'])('explicit later preparation opens at round one for %s and keeps the archived club', club => {
  const career = reload(sign(finished, club));
  const original = career.seasons.at(-1)!;
  const reported = readCareerPlayedLeagueView(original)!;
  expect(reported.preparation?.receipts).toHaveLength(38);
  expect(reported.preparation?.last?.trustAfter).toBe(2);
  expect(playedLeagueOffer(career, clubs)).toMatchObject({ league: 'Premier League' });
  const ordinary = reload(open(career, true));
  const prepared = reload(open(career, withPreparation));
  const expectedLedger = ordinary.pendingPlayedLeague!.ledger;
  const { preparation, ...otherLedgerValues } = prepared.pendingPlayedLeague!.ledger;
  expect(expectedLedger.preparation).toBeUndefined();
  expect(preparation).toMatchObject({ version: PLAYED_LEAGUE_PREPARATION_V3, rounds: [] });
  expect(preparation?.eligible).toHaveLength(38);
  expect(otherLedgerValues).toEqual(expectedLedger);
  expect(ordinary.seasons).toEqual(career.seasons);
  expect(prepared.seasons).toEqual(career.seasons);
  const view = readPendingPlayedLeague(prepared)!;
  expect(view).toMatchObject({ club, roundsPlayed: 0, preparation: { round: 1, phase: 'choose', trust: 0, previousMinutes: 0 } });
  expect(view.year).toBe(reported.year + 1);
  expect(advanceCareerPlayedLeague(prepared, clubs, { kind: 'round' })).toBe(prepared);
  const first = reload(advanceCareerPlayedLeague(prepared, clubs, { kind: 'prepare', choice: 'recover' }));
  expect(readPendingPlayedLeague(first)?.preparation?.current?.choice).toBe('recover');
  expect(readCareerPlayedLeagueView(first.seasons.at(-1)!)?.preparation).toEqual(reported.preparation);
  expect(open(career, false).pendingPlayedLeague).toBeUndefined();
});

it('keeps the accepted later-season choice through retirement advice and clears it after either response', () => {
  const career = { ...reload(sign(finished, 'Arsenal')), age: 29, overall: 74, peakOverall: 92, retirementSuggested: false };
  const wait = reload(open(career, withPreparation));
  expect(wait).toMatchObject({ phase: 'retirement_suggestion', playedLeagueAfterRetirement: 'with-preparation', age: 30 });
  expect(wait.pendingPlayedLeague).toBeUndefined();
  const continued = reload(seeded(1388345438, () => declineRetirementSuggestion(wait, clubs)));
  expect(continued.playedLeagueAfterRetirement).toBeUndefined();
  expect(readPendingPlayedLeague(continued)).toMatchObject({ roundsPlayed: 0, preparation: { phase: 'choose', trust: 0 } });
  const retired = acceptRetirementSuggestion(wait);
  expect(retired.playedLeagueAfterRetirement).toBeUndefined();
  expect(retired.pendingPlayedLeague).toBeUndefined();
  expect(manualRetire(wait).playedLeagueAfterRetirement).toBeUndefined();
  const ordinary = reload(open(career, true));
  expect(ordinary.playedLeagueAfterRetirement).toBe(true);
  expect(seeded(1388345438, () => declineRetirementSuggestion(ordinary, clubs)).pendingPlayedLeague?.ledger.preparation).toBeUndefined();
});

it('refuses the explicit choice for earlier policies and for careers without a later Premier offer', () => {
  const career = reload(sign(finished, 'Arsenal'));
  for (const policy of [undefined, PLAYED_LEAGUE_PREPARATION, PLAYED_LEAGUE_PREPARATION_V2] as const) {
    const older = { ...career, playedLeaguePreparation: policy };
    expect(open(older, withPreparation)).toBe(older);
  }
  const outside = reload(sign(finished, 'Real Madrid'));
  expect(playedLeagueOffer(outside, clubs)).toBeNull();
  expect(open(outside, withPreparation)).toBe(outside);
  const academy = seeded(2311597295, () => initCareer('Championship Proof', 'England', 'LB', '2020s', attributes,
    76, 2025, clubs, null, 88, null, null, 'Wolves'));
  const wolves = { ...sign(academy, 'Wolves'), playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3,
    playedChampionship: PLAYED_CHAMPIONSHIP_2026, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026 } as const;
  expect(playedLeagueOffer(wolves, clubs)).toMatchObject({ league: 'Championship', roundCount: 46 });
  expect(open(wolves, withPreparation)).toBe(wolves);
  expect(careerPlayedLeaguePreparation(wolves, 'Championship')).toBe(PLAYED_LEAGUE_PREPARATION);
});
