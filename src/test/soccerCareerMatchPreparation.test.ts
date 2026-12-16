import { beforeAll, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedLeaguePreparation, FALLBACK_CLUBS, initCareer,
  readCareerPlayedLeague, readPendingPlayedLeague, repairCareer, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import {
  PLAYED_LEAGUE_PREPARATION, PLAYED_LEAGUE_PREPARATION_V2, PLAYED_LEAGUE_PREPARATION_V3,
} from '@/lib/soccerCareerMatchPreparation';
import { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from '@/lib/soccerCareerPlayedLeagueBook';
import { playedLeagueView, PLAYED_PREMIER_SCORING_2026_V1, PLAYED_PREMIER_SCORING_2026_V2 } from '@/lib/soccerCareerPlayedLeague';
import { advancePlayedLeagueWithArchive } from '@/lib/soccerCareerPlayedLeagueEvents';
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

function signArsenal(position: 'CM' | 'LB') {
  const overall = 76;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', position, '2020s', stats,
    overall, 2026, clubs, null, 88, null, null, 'Arsenal')).value;
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs)).value;
  const contract = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal')!;
  expect(contract).toBeDefined();
  const state = seeded(12310, () => acceptOffer(offers, contract)).value;
  expect(state).toMatchObject({ phase: 'playing', currentClub: 'Arsenal' });
  return state;
}

beforeAll(() => {
  signed = signArsenal('CM');
});

function begin(career: CareerState, seed = seasonSeed) {
  return seeded(seed, () => advanceProSeason(reload(career), clubs, true, false, false, true));
}

it('holds a prepared matchday 34 shot and saves its two decisions on the actual fixture', () => {
  const defender = {
    ...signArsenal('LB'),
    playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
    playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
  } as const;
  let career = reload(begin(defender, 1161832600).value);
  expect(career.pendingPlayedLeague!.ledger.preparation?.eligible).toHaveLength(38);
  function submit(state: CareerState, action: PlayedCareerAction) {
    const { edition, rounds } = state.pendingPlayedLeague!.ledger;
    return advancePlayedLeagueWithArchive(state, clubs, { edition, afterRound: rounds.length, action }, () => 'full-preparation-proof');
  }
  for (let round = 1; round <= 33; round++) {
    if (round <= 6) {
      career = submit(career, { kind: 'prepare', choice: 'recover' });
      const moment = readPendingPlayedLeague(career)!.preparation?.current?.moment;
      if (moment) career = submit(career, { kind: 'preparation-decision', id: moment.id,
        choice: moment.situation === 'overlap' ? 'track-runner' : 'close-carrier' });
    }
    career = submit(career, { kind: 'round' });
    const attack = readPendingPlayedLeague(career)?.defensePending;
    if (attack) career = submit(career, { kind: 'defense', id: attack.id, choice: 'fast' });
  }
  expect(career.pendingPlayedLeague!.ledger.rounds).toHaveLength(33);
  const changedAvailability = reload(career);
  changedAvailability.pendingPlayedLeague!.ledger.preparation!.eligible[33] = false;
  expect(readPendingPlayedLeague(changedAvailability)).toBeNull();
  const absentChoice = reload(submit(career, { kind: 'round' }));
  expect(readPendingPlayedLeague(absentChoice)?.preparation?.last).toMatchObject({ round: 34, choice: 'skip', minutes: 0 });
  expect(readPendingPlayedLeague(absentChoice)?.pending).toBeNull();
  const prepared = reload(submit(career, { kind: 'prepare', choice: 'train' }));
  const held = reload(submit(prepared, { kind: 'round' }));
  const shot = readPendingPlayedLeague(held)!;
  expect(shot.nextOwn).toMatchObject({ round: 34, date: '2029-04-28' });
  expect(shot.pending).toMatchObject({ round: 34, minute: 82, score: [2, 2] });
  expect(shot.preparation?.current?.selection.appearance).toEqual({ onAt: 1, offAt: 91 });
  expect(held.playedMatchArchive?.events).toHaveLength(33);
  expect(submit(held, { kind: 'round' })).toBe(held);
  const action = { kind: 'goal', id: shot.pending!.id, choice: 'left' } as const;
  const accepted = reload(submit(held, action));
  const result = readPendingPlayedLeague(accepted)!;
  expect(result.receipt).toMatchObject({ outcome: 'goal', finalScore: [3, 2] });
  const saved = reload(submit(held, { ...action, choice: 'centre' }));
  expect(readPendingPlayedLeague(saved)?.receipt).toMatchObject({ outcome: 'saved', finalScore: [2, 2] });
  expect(result.preparation?.last).toMatchObject({ round: 34, choice: 'train', minutes: 90 });
  expect(accepted.playedMatchArchive?.events).toHaveLength(34);
  expect(accepted.playedMatchArchive?.events.at(-1)).toMatchObject({
    subject: { id: shot.nextOwn!.id }, timestamp: { round: 34, date: '2029-04-28' }, source: { action: 'goal' },
  });
  const fixture = result.rounds[33].matches.find(match => match.id === shot.nextOwn!.id)!;
  expect(fixture.goals).toContainEqual({ minute: 82, side: shot.pending!.home ? 'home' : 'away', credit: 'player' });
  expect(result.book?.fixture(fixture.id)).toMatchObject({ played: true, date: '2029-04-28' });
  expect(accepted.playedMatchArchive?.events.at(-1)?.payload).toMatchObject({
    homeScore: fixture.homeGoals, awayScore: fixture.awayGoals,
  });
  const baseline = readPendingPlayedLeague(absentChoice)!;
  expect(result.rounds[33].matches.filter(match => match.id !== fixture.id))
    .toEqual(baseline.rounds[33].matches.filter(match => match.id !== fixture.id));
  expect(submit(accepted, action)).toBe(accepted);
  const removed = reload(accepted);
  delete removed.pendingPlayedLeague!.ledger.receipt;
  expect(readPendingPlayedLeague(removed)).toBeNull();
  const changed = reload(accepted);
  const other = result.rounds[33].matches.findIndex(match => match.id !== fixture.id);
  const otherScore = changed.pendingPlayedLeague!.ledger.rounds[33].scores[other];
  otherScore[0] = otherScore[0] ? 0 : 1;
  expect(readPendingPlayedLeague(changed)).toBeNull();

  let injured = begin(defender, 3337567713).value;
  expect(injured.pendingPlayedLeague?.season.injuryWeeks).toBe(10);
  for (let round = 1; round <= 7; round++) {
    injured = submit(injured, { kind: 'prepare', choice: 'recover' });
    const cue = readPendingPlayedLeague(injured)?.preparation?.current?.moment;
    if (cue) injured = submit(injured, { kind: 'preparation-decision', id: cue.id, choice: cue.choices[0] });
    injured = submit(injured, { kind: 'round' });
  }
  expect(readPendingPlayedLeague(reload(injured))?.preparation?.last).toMatchObject({
    round: 7, minutes: 0, selection: { reason: 'unavailable', appearance: null },
  });
});

it('keeps the previous preparation and each earned match stop when skipping extra preparation', () => {
  const seed = 2950290756;
  const defender = {
    ...signArsenal('LB'), playedLeagueBook: PLAYED_PREMIER_BOOK_V1,
    playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2, playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
  } as const;
  let older = begin({ ...defender, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2 }, seed).value;
  let extended = begin({ ...defender, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3 }, seed).value;
  const stops: { round: number; type: string }[] = [];
  const step = (state: CareerState, action: PlayedCareerAction) => advanceCareerPlayedLeague(state, clubs, action);
  for (let count = 0; count < 30; count++) {
    const before = readPendingPlayedLeague(older)!;
    const now = readPendingPlayedLeague(extended)!;
    expect([now.roundsPlayed, now.state, now.pending, now.defensePending, now.tiebreak])
      .toEqual([before.roundsPlayed, before.state, before.pending, before.defensePending, before.tiebreak]);
    const earlyReceiptCount = Math.min(6, now.roundsPlayed);
    expect(now.preparation!.receipts.slice(0, earlyReceiptCount)).toEqual(before.preparation!.receipts);
    if (before.state === 'finished') break;
    const cue = before.preparation?.current?.moment;
    let action: PlayedCareerAction = { kind: 'next-decision' };
    if (before.pending) action = { kind: 'goal', id: before.pending.id, choice: 'fast' };
    else if (before.defensePending) action = { kind: 'defense', id: before.defensePending.id, choice: 'fast' };
    else if (before.tiebreak) action = { kind: 'tiebreak', id: before.tiebreak.id };
    else if (before.preparation?.phase === 'choose') action = { kind: 'prepare', choice: 'recover' };
    else if (before.preparation?.phase === 'moment' && cue) action = { kind: 'preparation-decision', id: cue.id,
      choice: cue.situation === 'overlap' ? 'track-runner' : 'close-carrier' };
    if (action.kind === 'goal' || action.kind === 'defense') {
      stops.push({ round: now.roundsPlayed + 1, type: action.kind });
      if (now.roundsPlayed >= 6) expect(now.preparation?.current?.choice).toBe('skip');
    }
    const nextOlder = step(older, action);
    expect(nextOlder).not.toBe(older);
    const nextExtended = step(extended, action);
    expect(nextExtended).not.toBe(extended);
    older = nextOlder;
    extended = nextExtended;
  }
  expect(stops).toContainEqual({ round: 34, type: 'goal' });
  expect(stops).toContainEqual({ round: 13, type: 'defense' });
  const whole = reload(extended);
  expect(readPendingPlayedLeague(whole)).toMatchObject({ state: 'finished', roundsPlayed: 38 });
  expect(whole.pendingPlayedLeague!.ledger.rounds).toEqual(older.pendingPlayedLeague!.ledger.rounds);
  expect(whole.pendingPlayedLeague!.ledger.defenseReceipts).toEqual(older.pendingPlayedLeague!.ledger.defenseReceipts);
  expect(whole.pendingPlayedLeague!.ledger.receipt).toEqual(older.pendingPlayedLeague!.ledger.receipt);
  expect(whole.pendingPlayedLeague!.ledger.preparation!.rounds.slice(6).every(receipt => receipt.choice === 'skip')).toBe(true);
  const finished = reload(seeded(99, () => step(whole, { kind: 'finish' })).value);
  expect(readCareerPlayedLeague(finished.seasons.at(-1)!)?.preparation?.rounds).toHaveLength(38);
  expect(careerPlayedLeaguePreparation(finished, 'Premier League')).toBeUndefined();
  expect(careerPlayedLeaguePreparation({ ...defender, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3,
    playedLeagueCareer: true }, 'Premier League')).toBe(PLAYED_LEAGUE_PREPARATION_V3);
  expect(careerPlayedLeaguePreparation({ ...defender, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V3 }, 'Championship'))
    .toBe(PLAYED_LEAGUE_PREPARATION);
});

it('reopens preparation through matchday six and preserves the first three settled rounds', () => {
  const prefix = { ...signed, playedLeagueBook: PLAYED_PREMIER_BOOK_V1 } as const;
  const previous = begin({ ...prefix, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION });
  const extended = begin({ ...prefix, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2 });
  let legacy = reload(previous.value);
  let career = reload(extended.value);
  const legacyOpen = legacy.pendingPlayedLeague!.ledger;
  const extendedOpen = career.pendingPlayedLeague!.ledger;
  expect(extendedOpen.preparation?.eligible).toHaveLength(6);
  expect(extended.draws).toBe(previous.draws);
  expect(extendedOpen.edition).toBe(legacyOpen.edition);
  expect(extendedOpen.player.appearances).toEqual(legacyOpen.player.appearances);
  expect(extendedOpen.preparation?.eligible.slice(0, 3)).toEqual(legacyOpen.preparation?.eligible);

  function prepare(state: CareerState, round: number) {
    const selected = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'prepare', choice: 'recover' }));
    const brief = readPendingPlayedLeague(selected)?.preparation;
    expect(brief?.current).toMatchObject({ round, choice: 'recover' });
    const moment = brief?.current?.moment;
    return moment ? reload(advanceCareerPlayedLeague(selected, clubs,
      { kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] })) : selected;
  }

  for (let round = 1; round <= 6; round++) {
    expect(advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' })).toBe(career);
    career = prepare(career, round);
    const before = readPendingPlayedLeague(career)!;
    const fixture = before.nextOwn!;
    expect(before.roundsPlayed).toBe(round - 1);
    if (round > 3) expect(before.preparation?.current?.moment).toBeUndefined();
    career = reload(advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' }));
    legacy = reload(advanceCareerPlayedLeague(round <= 3 ? prepare(legacy, round) : legacy, clubs, { kind: 'round' }));
    const current = career.pendingPlayedLeague!.ledger;
    const old = legacy.pendingPlayedLeague!.ledger;
    const result = readPendingPlayedLeague(career)!;
    const receipt = result.preparation!.last!;
    expect(result.roundsPlayed).toBe(round);
    expect(receipt.round).toBe(round);
    expect(result.nextOwn?.round).toBe(round + 1);
    expect(result.book!.fixture(fixture.id)?.played).toBe(true);
    expect(current.rounds[round - 1].scores).toEqual(old.rounds[round - 1].scores);
    expect(current.rounds[round - 1].goals.map(({ minute, side }) => ({ minute, side })))
      .toEqual(old.rounds[round - 1].goals.map(({ minute, side }) => ({ minute, side })));
    if (round <= 3) {
      expect(current.rounds[round - 1]).toEqual(old.rounds[round - 1]);
      expect(receipt).toEqual(old.preparation!.rounds[round - 1]);
    }
  }
  expect(readPendingPlayedLeague(career)?.preparation).toMatchObject({ phase: 'complete', round: 6 });
  expect(readPendingPlayedLeague(legacy)?.preparation).toMatchObject({ phase: 'complete', round: 3 });
  const damaged = reload(career);
  const eligibility = damaged.pendingPlayedLeague!.ledger.preparation!.eligible;
  eligibility[4] = !eligibility[4];
  expect(readPendingPlayedLeague(damaged)).toBeNull();
  while (readPendingPlayedLeague(legacy)?.state !== 'finished') {
    const old = readPendingPlayedLeague(legacy)!;
    const current = readPendingPlayedLeague(career)!;
    expect([current.state, current.pending, current.tiebreak]).toEqual([old.state, old.pending, old.tiebreak]);
    const action: PlayedCareerAction = old.pending ? { kind: 'goal', id: old.pending.id, choice: 'fast' }
      : old.tiebreak ? { kind: 'tiebreak', id: old.tiebreak.id } : { kind: 'next-decision' };
    const next = advanceCareerPlayedLeague(legacy, clubs, action);
    expect(next).not.toBe(legacy);
    legacy = next;
    career = advanceCareerPlayedLeague(career, clubs, action);
  }
  expect(career.pendingPlayedLeague!.ledger.rounds.slice(6)).toEqual(legacy.pendingPlayedLeague!.ledger.rounds.slice(6));
  expect(readPendingPlayedLeague(career)?.state).toBe('finished');
});

it('settles preparation and a genuine defensive break from the same dated fixture once', () => {
  const defender = {
    ...signArsenal('LB'), playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeagueDepth: PLAYED_PREMIER_DEPTH_V2,
    playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2,
  } as const;
  let career = reload(begin(defender, 2950290756).value);
  function submit(state: CareerState, action: PlayedCareerAction) {
    const { edition, rounds } = state.pendingPlayedLeague!.ledger;
    return advancePlayedLeagueWithArchive(state, clubs, { edition, afterRound: rounds.length, action }, () => 'preparation-proof');
  }

  for (let round = 1; round <= 5; round++) {
    career = reload(submit(career, { kind: 'prepare', choice: 'recover' }));
    const moment = readPendingPlayedLeague(career)?.preparation?.current?.moment;
    if (moment) career = reload(submit(career, { kind: 'preparation-decision', id: moment.id,
      choice: moment.situation === 'overlap' ? 'track-runner' : 'close-carrier' }));
    career = reload(submit(career, { kind: 'round' }));
  }
  expect(career.playedMatchArchive?.events).toHaveLength(5);
  const resting = reload(submit(career, { kind: 'prepare', choice: 'recover' }));
  const training = reload(submit(career, { kind: 'prepare', choice: 'train' }));
  const held = reload(submit(resting, { kind: 'round' }));
  const view = readPendingPlayedLeague(held)!;
  expect(view.preparation?.current?.selection.appearance).toEqual({ onAt: 1, offAt: 91 });
  expect(view.nextOwn).toMatchObject({ round: 6, date: '2028-10-14' });
  expect(view.defensePending).toMatchObject({ round: 6, role: 'defender' });
  expect(view.roundsPlayed).toBe(5);
  expect(view.preparation?.receipts).toHaveLength(5);
  expect(held.playedMatchArchive).toEqual(career.playedMatchArchive);
  expect(submit(held, { kind: 'round' })).toBe(held);
  const action = { kind: 'defense', id: view.defensePending!.id, choice: 'fast' } as const;
  const settled = reload(submit(held, action));
  const trainedStop = reload(submit(training, { kind: 'round' }));
  const trainedDefense = readPendingPlayedLeague(trainedStop)!.defensePending!;
  expect(trainedDefense.round).toBe(6);
  const trainedMatch = reload(submit(trainedStop, { kind: 'defense', id: trainedDefense.id, choice: 'fast' }));
  const settledView = readPendingPlayedLeague(settled)!;
  expect(settledView.preparation?.last).toMatchObject({ round: 6, minutes: 90, choice: 'recover' });
  expect(readPendingPlayedLeague(trainedMatch)?.preparation?.last).toMatchObject({ round: 6, minutes: 18, choice: 'train' });
  expect(settled.pendingPlayedLeague!.ledger.rounds[5].scores).toEqual(trainedMatch.pendingPlayedLeague!.ledger.rounds[5].scores);
  const event = settled.playedMatchArchive!.events.at(-1)!;
  expect(settled.playedMatchArchive?.events).toHaveLength(6);
  expect(event).toMatchObject({ subject: { id: view.nextOwn!.id }, timestamp: { round: 6, date: '2028-10-14' },
    source: { action: 'defense' } });
  expect(submit(settled, action)).toBe(settled);
  const damaged = reload(settled);
  damaged.pendingPlayedLeague!.ledger.defenseReceipts = [];
  expect(readPendingPlayedLeague(damaged)).toBeNull();

  let injured = reload(begin(defender, 4203545326).value);
  expect(injured.pendingPlayedLeague!.season.injuryWeeks).toBe(4);
  for (let round = 1; round <= 4; round++) {
    injured = reload(submit(injured, { kind: 'prepare', choice: 'recover' }));
    const moment = readPendingPlayedLeague(injured)?.preparation?.current?.moment;
    if (moment) injured = reload(submit(injured, { kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] }));
    injured = reload(submit(injured, { kind: 'round' }));
  }
  expect(readPendingPlayedLeague(injured)?.preparation?.last).toMatchObject({
    round: 4, minutes: 0, selection: { reason: 'unavailable', appearance: null },
  });
});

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
  const fastExtended = seeded(seasonSeed, () => advanceProSeason(reload({
    ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2,
  }), clubs, true));
  expect(fastExtended.draws).toBe(fastPrevious.draws);
  expect(fastExtended.value).toEqual({ ...fastPrevious.value, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION_V2 });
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
