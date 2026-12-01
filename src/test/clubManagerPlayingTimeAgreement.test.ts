import { describe, expect, it } from 'vitest';
import {
  canOfferPlayingTimeAgreement, canRevisePlayingTimeAgreement, isAvailable, loadCareer, loanOutPlayer,
  offerPlayingTimeAgreement, playNextEntry, recallLoanedPlayer, releasePlayer, resumeMatch, revisePlayingTimeAgreement,
  startCareer, startSecondHalf, type CareerState,
} from '@/lib/clubManager';
import { simToWeek } from '@/lib/clubManagerCalendar';
import {
  listPlayingTimeAgreements, playingTimeAgreementTarget, PLAYING_TIME_AGREEMENT_HISTORY, type PlayingTimeAgreement,
} from '@/lib/clubManagerPlayingTimeAgreement';

function seeded<T>(initial: number, simulate: () => T) {
  const previous = Math.random;
  let value = initial;
  let draws = 0;
  Math.random = () => {
    draws++;
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
  try { return { result: simulate(), draws }; } finally { Math.random = previous; }
}

const load = (career: CareerState) => loadCareer(JSON.stringify(career))!;
const book = (career: CareerState, playerId: string) => offerPlayingTimeAgreement(career, playerId)!;
const agreement = (career: CareerState) => listPlayingTimeAgreements(career)[0];

function fixture() {
  const career = seeded(12207, () => startCareer('Sevilla')).result;
  const starter = career.squad.find(p => p.position === 'GK' && career.xiIds.includes(p.id) && isAvailable(p) && !p.onLoan)!;
  const reserve = career.squad.find(p => p.position !== 'GK' && !career.xiIds.includes(p.id) && isAvailable(p) && !p.onLoan)!;
  expect(starter).toBeDefined();
  expect(reserve).toBeDefined();
  return { career, starter, reserve };
}

function fixtureAt(career: CareerState, leagueMatch: number) {
  return career.calendar.map((entry, i) => ({ entry, i }))
    .filter(({ entry, i }) => entry.type === 'league' && i >= career.week)[leagueMatch - 1].i;
}

function playLeague(career: CareerState, seed: number) {
  return seeded(seed, () => {
    let current = career;
    for (let attempts = 0; attempts < 14; attempts++) {
      const result = playNextEntry(current, { skipHalftime: true });
      if (result.report?.competition === 'league') return result;
      if (result.state.week <= current.week) break;
      current = result.state;
    }
    throw new Error('No league fixture settled');
  });
}

describe('Club Manager playing-time agreements', () => {
  it('signs for a real available player without drawing football or writing to the old save', () => {
    const { career, starter } = fixture();
    expect(canOfferPlayingTimeAgreement(career, starter.id)).toBe(true);
    const original = JSON.stringify(career);
    const { result: withAgreement, draws } = seeded(114, () => book(career, starter.id));
    expect(draws).toBe(0);
    expect(JSON.stringify(career)).toBe(original);
    expect(agreement(load(withAgreement))).toEqual(agreement(withAgreement));
    expect(agreement(withAgreement)).toMatchObject({
      club: career.clubName, playerId: starter.id, playerName: starter.name,
      status: 'active', terms: { matchCount: 4, startTarget: 2, fixtures: [] },
    });
    expect(offerPlayingTimeAgreement(withAgreement, starter.id)).toBeNull();
    const kickoff = seeded(921, () => playNextEntry(career)).result;
    expect(kickoff.live).toBeDefined();
    expect(offerPlayingTimeAgreement(kickoff.state, starter.id)).toBeNull();
    expect(offerPlayingTimeAgreement(career, 'absent-player')).toBeNull();
    const unavailable = structuredClone(career);
    unavailable.squad.find(p => p.id === starter.id)!.injuryWeeks = 3;
    expect(offerPlayingTimeAgreement(unavailable, starter.id)).toBeNull();
    expect(offerPlayingTimeAgreement({ ...career, week: fixtureAt(career, 1), calendar: career.calendar.slice(0, fixtureAt(career, 3) + 1) }, starter.id)).toBeNull();
  });

  it('records the starting team in both viewing speeds and preserves that entry through midmatch reload', () => {
    const { career, starter } = fixture();
    const start = book(career, starter.id);
    const watched = seeded(446, () => playNextEntry(start)).result;
    expect(watched.live?.startXi).toContain(starter.id);
    expect(agreement(load(watched.state)).terms.fixtures).toEqual([]);
    const second = seeded(447, () => startSecondHalf(load(watched.state))).result!;
    const reviewed = seeded(448, () => resumeMatch(second)).result;
    const quick = playLeague(start, 446).result;
    expect(agreement(reviewed.state).terms.fixtures).toEqual(agreement(quick.state).terms.fixtures);
    expect(agreement(quick.state).terms.fixtures).toMatchObject([{ week: career.week, outcome: 'started' }]);
    expect(agreement(load(reviewed.state))).toEqual(agreement(reviewed.state));
    expect(agreement(reviewed.state).status).toBe('active');
  });

  it('keeps an agreement after actual starts and breaks one for an available omitted player at the fourth league result', () => {
    const { career, starter, reserve } = fixture();
    let kept = book(career, starter.id);
    let missed = book(career, reserve.id);
    let ordinary = career;
    for (let i = 0; i < 4; i++) {
      const base = playLeague(ordinary, 90501 + i);
      const played = playLeague(kept, 90501 + i);
      const leftOut = playLeague(missed, 90501 + i);
      for (const side of [played, leftOut]) {
        expect(side.draws).toBe(base.draws);
        expect(side.result.report).toMatchObject({ homeGoals: base.result.report!.homeGoals, awayGoals: base.result.report!.awayGoals });
      }
      ordinary = base.result.state;
      kept = played.result.state;
      missed = leftOut.result.state;
      expect(agreement(kept).terms.fixtures).toHaveLength(i + 1);
      expect(agreement(missed).terms.fixtures).toHaveLength(i + 1);
      if (i < 3) expect(agreement(missed).closed).toBeUndefined();
    }
    expect(agreement(kept)).toMatchObject({ status: 'fulfilled', closed: { reason: 'review' } });
    expect(agreement(missed)).toMatchObject({ status: 'broken', closed: { reason: 'review', moraleChange: -6 } });
    expect(agreement(missed).terms.fixtures.every(f => f.outcome === 'not-started')).toBe(true);
    const closed = agreement(missed);
    expect(agreement(playLeague(load(missed), 90505).result.state)).toEqual(closed);
  });

  it('replaces the remaining terms after a suspension and preserves the first fixture as evidence', () => {
    const { career, starter } = fixture();
    const offered = structuredClone(book(career, starter.id));
    const original = agreement(offered);
    expect(canRevisePlayingTimeAgreement(offered, original.id)).toBe(false);
    offered.squad.find(p => p.id === starter.id)!.suspendedMatches = 1;
    const first = playLeague(offered, 7112).result.state;
    expect(agreement(first).terms.fixtures).toMatchObject([{ outcome: 'suspended' }]);
    expect(canRevisePlayingTimeAgreement(first, original.id)).toBe(true);
    const revised = load(revisePlayingTimeAgreement(first, original.id)!);
    expect(listPlayingTimeAgreements(revised)).toHaveLength(1);
    expect(agreement(revised)).toMatchObject({
      id: original.id, status: 'active', terms: { matchCount: 2, startTarget: 1, fixtures: [] }, previousTerms: agreement(first).terms,
    });
    expect(revisePlayingTimeAgreement(revised, original.id)).toBeNull();
    const second = playLeague(revised, 7113).result.state;
    const ending = playLeague(second, 7114).result.state;
    expect(agreement(ending)).toMatchObject({ id: original.id, status: 'fulfilled', closed: { reason: 'review' } });
    expect(agreement(ending).terms.fixtures).toHaveLength(2);
    expect(agreement(ending).previousTerms).toEqual(agreement(first).terms);
  });

  it('excuses a player unavailable for every real review fixture and closes a departing player promptly', () => {
    const { career, reserve } = fixture();
    let unavailable = structuredClone(book(career, reserve.id));
    for (let i = 0; i < 4; i++) {
      unavailable.squad.find(p => p.id === reserve.id)!.injuryWeeks = 8;
      unavailable = playLeague(unavailable, 120 + i).result.state;
    }
    expect(playingTimeAgreementTarget(agreement(unavailable).terms)).toBe(0);
    expect(agreement(unavailable)).toMatchObject({ status: 'excused', closed: { reason: 'review', moraleChange: 0 } });

    const active = book(career, reserve.id);
    const released = releasePlayer(active, reserve.id)!;
    expect(released.squad.find(p => p.id === reserve.id)).toBeUndefined();
    expect(agreement(load(released))).toMatchObject({ status: 'excused', closed: { reason: 'player-left', moraleChange: 0 } });
    expect(agreement(active).status).toBe('active');
  });

  it('records the same league opportunities when using the Calendar to advance', () => {
    const { career, starter } = fixture();
    const active = book(career, starter.id);
    const target = fixtureAt(active, 4) + 1;
    const together = seeded(2255, () => simToWeek(load(active), target)).result;
    const oneAtATime = seeded(2255, () => {
      let state = load(active);
      for (let next = state.week + 1; next <= target; next++) state = simToWeek(state, next).state;
      return state;
    }).result;
    expect(together.state.week).toBe(target);
    expect(agreement(together.state)).toEqual(agreement(oneAtATime));
    expect(agreement(together.state).terms.fixtures).toHaveLength(4);
    expect(agreement(together.state).closed?.reason).toBe('review');
  });

  it('preserves an active agreement and recent receipts in a long career with repeated or unreadable records', () => {
    const { career, starter, reserve } = fixture();
    const original = agreement(book(career, starter.id));
    const receipts: PlayingTimeAgreement[] = Array.from({ length: PLAYING_TIME_AGREEMENT_HISTORY + 2 }, (_, index) => ({
      ...original,
      id: `completed-${index}`,
      status: 'excused',
      closed: { week: original.terms.startWeek, reason: 'player-left', moraleChange: 0 },
    }));
    const state: CareerState = {
      ...career,
      playingTimeAgreements: [...receipts, { ...original, playerName: '' }, original, { ...original, id: 'duplicate-active' }],
    };
    const result = listPlayingTimeAgreements(load(book(state, reserve.id)));
    expect(result.filter(item => item.status === 'active').map(item => item.playerId)).toEqual([reserve.id, starter.id]);
    expect(result.filter(item => item.status === 'excused')).toEqual(receipts.slice(0, PLAYING_TIME_AGREEMENT_HISTORY));
  });

  it('keeps the original receipt when a player returns from a loan and agrees new terms in the same week', () => {
    const { career, reserve } = fixture();
    const first = book(career, reserve.id);
    const away = seeded(12207, () => loanOutPlayer(first, reserve.id, undefined, 0.4, 'straight')).result!;
    const back = recallLoanedPlayer(away, reserve.id)!;
    expect(back.week).toBe(first.week);
    expect(canOfferPlayingTimeAgreement(back, reserve.id)).toBe(true);

    const records = listPlayingTimeAgreements(load(book(back, reserve.id)));
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({ playerId: reserve.id, status: 'active' });
    expect(records[1]).toMatchObject({ id: agreement(first).id, status: 'excused', closed: { reason: 'player-left', moraleChange: 0 } });
    expect(records[0].id).not.toBe(records[1].id);
    expect(agreement(first).status).toBe('active');
  });

  it('continues a valid agreement when a contradictory review with the same ID precedes it in the save', () => {
    const { career, starter } = fixture();
    const booked = book(career, starter.id);
    const original = agreement(booked);
    const earlyReview: PlayingTimeAgreement = {
      ...original, status: 'fulfilled', closed: { week: booked.week, reason: 'review', moraleChange: 4 },
    };
    const earlyDeparture: PlayingTimeAgreement = {
      ...original, status: 'excused', closed: { week: booked.week, reason: 'player-left', moraleChange: 0 },
      terms: { ...original.terms, fixtures: [{ week: booked.week + 2, opponent: 'Alavés', outcome: 'started' }] },
    };
    const unsupportedRevision: PlayingTimeAgreement = { ...original, terms: { ...original.terms, matchCount: 2, startTarget: 1 } };
    const opened = load({ ...booked, playingTimeAgreements: [earlyReview, earlyDeparture, unsupportedRevision, original] });
    expect(listPlayingTimeAgreements(opened)).toEqual([original]);
    expect(agreement(playLeague(opened, 446).result.state).terms.fixtures).toMatchObject([{ outcome: 'started' }]);
  });
});
