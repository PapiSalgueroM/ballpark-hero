import { beforeAll, expect, it, vi } from 'vitest';
import { ballotLeague, ballotSchedule } from '@/lib/soccerBallotSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer,
  readCareerPlayedLeague, readPendingPlayedLeague, repairCareer, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';
import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from '@/lib/soccerCareerPlayedLeagueBook';
import { playedLeagueView, PLAYED_PREMIER_SCORING_2026_V1, PLAYED_PREMIER_SCORING_2026_V2 } from '@/lib/soccerCareerPlayedLeague';
import { PREMIER_STRENGTH_V1 } from '@/lib/soccerCareerPremierStrength';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const clubs = FALLBACK_CLUBS;
const seasonSeed = 1388345438;
let signed: CareerState;

function seeded<T>(seed: number, run: () => T): { value: T; draws: number } {
  let draws = 0;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    draws++;
    return seed / 4294967296;
  });
  try { return { value: run(), draws }; }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function reload(career: CareerState): CareerState {
  const data = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  expect(isSoccerCareerSave(data)).toBe(true);
  return repairCareer(data as CareerState);
}

beforeAll(() => {
  const overall = 76;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'CM', '2020s', stats,
    overall, 2026, clubs, null, 88, null, null, 'Arsenal')).value;
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs)).value;
  const contract = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal')!;
  expect(contract).toBeDefined();
  signed = seeded(12310, () => acceptOffer(offers, contract)).value;
  expect(signed).toMatchObject({ phase: 'playing', currentClub: 'Arsenal' });
});

function begin(career: CareerState) {
  return seeded(seasonSeed, () => advanceProSeason(reload(career), clubs, true, false, false, true));
}

it('carries a full live campaign through prepared weeks, the match book, player totals and the season archive', () => {
  let current = reload(begin({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
    playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2, playedPremierStrength: PREMIER_STRENGTH_V1,
  }).value);
  const baseline = current.pendingPlayedLeague!.baseline;
  const step = (action: PlayedCareerAction) => {
    const next = advanceCareerPlayedLeague(current, clubs, action);
    expect(next).not.toBe(current);
    current = reload(next);
    return readPendingPlayedLeague(current)!;
  };
  let decisions = 0;
  const original = current;
  let view = readPendingPlayedLeague(current)!;
  for (let round = 1; round <= 38; round++) {
    if (view.preparation?.phase === 'choose') {
      view = step({ kind: 'prepare', choice: 'train' });
      const moment = view.preparation?.current?.moment;
      if (moment) view = step({ kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] });
    }
    const fixture = view.nextOwn!.id;
    view = step({ kind: 'kickoff', fixture });
    expect(advanceCareerPlayedLeague(current, clubs, { kind: 'next-decision' })).toBe(current);
    expect(advanceCareerPlayedLeague(current, clubs, { kind: 'finish' })).toBe(current);
    while (view.live!.stop) {
      const stop = view.live!.stop;
      view = step({ kind: 'match-call', id: stop.id, choice: stop.kind === 'shot' ? 'centre'
        : stop.kind === 'break' ? 'fast' : round % 2 === 0 ? 'commit' : 'support' });
      decisions++;
    }
    const live = view.live!;
    expect(view.roundsPlayed).toBe(round - 1);
    view = step({ kind: 'whistle', fixture });
    expect(view.roundsPlayed).toBe(round);
    expect(view.rounds[round - 1].matches.find(m => m.id === fixture)?.goals).toEqual(live.goals);
    if (round === 1 || round === 38) {
      const book = view.book!.fixture(fixture)!;
      expect(book.goals.map(g => g.minute)).toEqual(live.goals.map(g => g.minute));
      expect(book.halfTime).toEqual(['home', 'away'].map(side => live.goals.filter(g => g.side === side && g.minute <= 45).length));
      expect(view.book!.leaders().matches).toBe(10 * round);
    }
  }
  expect(decisions).toBeGreaterThan(5);
  while (view.tiebreak) view = step({ kind: 'tiebreak', id: view.tiebreak.id });
  const saved = reload(seeded(19, () => advanceCareerPlayedLeague(current, clubs, { kind: 'finish' })).value);
  const row = saved.seasons.at(-1)!;
  expect(row.leagueApps).toBe(view.stats.apps);
  expect(row.goals).toBe(baseline.otherGoals + view.stats.goals);
  expect(row.assists).toBe(baseline.otherAssists + view.stats.assists);
  expect(row.leagueFinish).toBe(view.ownPlace);
  expect(saved.contractYearsLeft).toBe(Math.max(0, original.contractYearsLeft - 1));
  expect(playedLeagueView(readCareerPlayedLeague(row)!)!.rounds).toEqual(view.rounds);
  expect(ballotSchedule(row)).toMatchObject({ start: '26 Aug 2028', end: '27 May 2029', apps: view.stats.apps });
  expect(ballotSchedule({ ...row, leagueApps: view.stats.apps + 1 })).toBeUndefined();
  expect(ballotSchedule({ ...row, leagueFinish: 0 })).toBeUndefined();
  expect(ballotSchedule({ ...row, year: 2029 })).toBeUndefined();
  const league = ballotLeague(row)!;
  expect(league.clubs).toHaveLength(20);
  expect(league.mean).toBeCloseTo(1.36, 3);
  expect(league.clubs.reduce((sum, t) => sum + t.scored - t.allowed, 0)).toBeCloseTo(0, 9);
  expect(ballotLeague({ ...row, playedLeagueStrengthSeal: 'wrong' })).toBeUndefined();
  expect(advanceCareerPlayedLeague(saved, clubs, { kind: 'finish' })).toBe(saved);
}, 120000);

it('opens a saved preparation chapter only in a flagged played season and waits for a choice', () => {
  const ordinary = begin(signed);
  const flagged = begin({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION });
  const career = reload(flagged.value);
  const view = readPendingPlayedLeague(career);
  expect(ordinary.value.phase).toBe('played_league');
  expect(readPendingPlayedLeague(ordinary.value)?.preparation).toBeUndefined();
  expect(view).toMatchObject({ roundsPlayed: 0, totalRounds: 38, preparation: { phase: 'choose', round: 1, trust: 0 } });
  expect(flagged.draws).toBe(ordinary.draws);
  expect(ordinary.value.pendingPlayedLeague?.ledger.scoring).toBeUndefined();
  expect(career.pendingPlayedLeague?.ledger.scoring).toBe(PLAYED_PREMIER_SCORING_2026_V1);
  expect(career.pendingPlayedLeague?.ledger.edition).not.toBe(ordinary.value.pendingPlayedLeague?.ledger.edition);
  expect(advanceCareerPlayedLeague(career, clubs, { kind: 'round' })).toBe(career);
  expect(advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' })).toBe(career);
  expect(advanceCareerPlayedLeague(career, clubs, { kind: 'finish' })).toBe(career);

  const selected = reload(advanceCareerPlayedLeague(career, clubs, { kind: 'prepare', choice: 'train' }));
  expect(readPendingPlayedLeague(selected)?.preparation?.current?.choice).toBe('train');
  expect(advanceCareerPlayedLeague(selected, clubs, { kind: 'prepare', choice: 'recover' })).toBe(selected);
  expect(selected.weeklyWage).toBe(career.weeklyWage);
  expect(selected.contractYearsLeft).toBe(career.contractYearsLeft);
});

it('protects the opening eligibility and keeps Fast Season byte-stable apart from the opt-in flag', () => {
  const flagged = { ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION } as const;
  const opening = begin(flagged).value;
  const damaged = reload(opening);
  const chapter = damaged.pendingPlayedLeague!.ledger.preparation!;
  expect(chapter.eligible).toHaveLength(3);
  chapter.eligible = [!chapter.eligible[0], chapter.eligible[1], chapter.eligible[2]];
  expect(readPendingPlayedLeague(damaged)).toBeNull();

  const damagedScoring = reload(opening);
  delete damagedScoring.pendingPlayedLeague!.ledger.scoring;
  expect(readPendingPlayedLeague(damagedScoring)).toBeNull();

  const fastCurrent = seeded(seasonSeed, () => advanceProSeason(reload(flagged), clubs, true));
  const fastPrevious = seeded(seasonSeed, () => advanceProSeason(reload(signed), clubs, true));
  const { playedLeaguePreparation, ...sameCareer } = fastCurrent.value;
  expect(playedLeaguePreparation).toBe(PLAYED_LEAGUE_PREPARATION);
  expect(fastCurrent.draws).toBe(fastPrevious.draws);
  expect(sameCareer).toEqual(fastPrevious.value);
});

it('reopens the match choice, settles the full league once and keeps the match receipts in the career history', () => {
  const opening = reload(begin({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION }).value);
  let career = opening;
  let answered = 0;
  for (let round = 1; round <= 3; round++) {
    career = reload(advanceCareerPlayedLeague(career, clubs, { kind: 'prepare', choice: round === 1 ? 'train' : 'recover' }));
    const view = readPendingPlayedLeague(career)!;
    expect(view.preparation?.round).toBe(round);
    const moment = view.preparation?.current?.moment;
    if (moment) {
      expect(view.preparation?.phase).toBe('moment');
      expect(advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' })).toBe(career);
      const decision = { kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] } as const;
      career = reload(advanceCareerPlayedLeague(career, clubs, decision));
      expect(advanceCareerPlayedLeague(career, clubs, decision)).toBe(career);
      expect(readPendingPlayedLeague(career)?.preparation?.current?.decision?.choice).toBe(decision.choice);
      answered++;
    }
    expect(readPendingPlayedLeague(career)?.preparation?.phase).toBe('ready');
    career = reload(advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' }));
    const result = readPendingPlayedLeague(career)!;
    expect(result.roundsPlayed).toBe(round);
    expect(result.preparation?.last?.round).toBe(round);
    expect(career.weeklyWage).toBe(opening.weeklyWage);
    expect(career.contractYearsLeft).toBe(opening.contractYearsLeft);
  }
  expect(answered).toBeGreaterThan(0);
  expect(readPendingPlayedLeague(career)?.preparation?.phase).toBe('complete');

  for (let step = 0; step < 60; step++) {
    const view = readPendingPlayedLeague(career)!;
    if (view.state === 'finished') break;
    let action: PlayedCareerAction = { kind: 'next-decision' };
    if (view.pending) action = { kind: 'goal', id: view.pending.id, choice: 'fast' };
    else if (view.defensePending) action = { kind: 'defense', id: view.defensePending.id, choice: 'fast' };
    else if (view.tiebreak) action = { kind: 'tiebreak', id: view.tiebreak.id };
    const advanced = advanceCareerPlayedLeague(career, clubs, action);
    expect(advanced).not.toBe(career);
    career = advanced;
  }
  const final = readPendingPlayedLeague(career)!;
  expect(final).toMatchObject({ state: 'finished', roundsPlayed: 38 });
  const settled = reload(seeded(19, () => advanceCareerPlayedLeague(career, clubs, { kind: 'finish' })).value);
  expect(opening.age).toBe(signed.age + 1);
  expect(settled.age).toBe(opening.age);
  expect(settled.contractYearsLeft).toBe(Math.max(0, opening.contractYearsLeft - 1));
  expect(settled.pendingPlayedLeague).toBeUndefined();
  expect(settled.playedLeagueCareer).toBe(true);
  expect(advanceCareerPlayedLeague(settled, clubs, { kind: 'finish' })).toBe(settled);
  const row = settled.seasons.at(-1)!;
  expect(row.leagueApps).toBe(final.stats.apps);
  expect(playedLeagueView(readCareerPlayedLeague(row)!)).toEqual(final);
});

it('opens and reloads the dated match book through a signed pro career', () => {
  const ordinary = begin({ ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION });
  const marked = begin({
    ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION, playedLeagueBook: PLAYED_PREMIER_BOOK_V1,
  });
  const opening = reload(marked.value);
  const start = readPendingPlayedLeague(opening)!;
  const fixture = start.nextOwn!;
  expect(marked.draws).toBe(ordinary.draws);
  expect(opening.pendingPlayedLeague?.ledger.edition).toBe(ordinary.value.pendingPlayedLeague?.ledger.edition);
  expect(fixture.date).toMatch(/^2028-08-/);
  expect(start.book?.fixture(fixture.id)).toMatchObject({ played: false, date: fixture.date });
  const tampered = reload(opening);
  Object.assign(tampered.pendingPlayedLeague!.ledger, { bookSeal: 'changed' });
  expect(readPendingPlayedLeague(tampered)).toBeNull();

  let career = reload(advanceCareerPlayedLeague(opening, clubs, { kind: 'prepare', choice: 'train' }));
  const decision = readPendingPlayedLeague(career)?.preparation?.current?.moment;
  if (decision) {
    career = reload(advanceCareerPlayedLeague(career, clubs,
      { kind: 'preparation-decision', id: decision.id, choice: decision.choices[0] }));
  }
  const latest = reload(advanceCareerPlayedLeague(career, clubs, { kind: 'round' }));
  const view = readPendingPlayedLeague(latest)!;
  const report = view.book!.fixture(fixture.id)!;
  const display = view.rounds[0].matches.find(match => match.id === fixture.id)!;
  expect(view.roundsPlayed).toBe(1);
  expect(report.played).toBe(true);
  expect(report.goals).toHaveLength(display.homeGoals! + display.awayGoals!);
  expect(view.book!.leaders().matches).toBe(10);
  expect(readPendingPlayedLeague(reload(latest))!.book!.fixture(fixture.id)).toEqual(report);
});

it('pins the expanded squads only for a newly marked career and keeps the same scoring inputs', () => {
  const edition = 'premier-league-squad-depth-v1' as const;
  const oldCareer = { ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION, playedLeagueBook: PLAYED_PREMIER_BOOK_V1 } as const;
  const earlier = begin(oldCareer);
  const latest = begin({ ...oldCareer, playedLeagueDepth: edition });
  const earlierLedger = earlier.value.pendingPlayedLeague!.ledger;
  const latestLedger = latest.value.pendingPlayedLeague!.ledger;
  expect(latest.draws).toBe(earlier.draws);
  expect(latestLedger.edition).toBe(earlierLedger.edition);
  expect(latestLedger.book?.depth).toBe(edition);
  expect(earlierLedger.book?.depth).toBeUndefined();
  expect(latestLedger.book!.rosters.every(row => row.players.length >= 29 && row.players.length <= 31)).toBe(true);
  const restored = readPendingPlayedLeague(reload(latest.value))!;
  expect(restored.book?.fixture(restored.nextOwn!.id)?.played).toBe(false);
});
