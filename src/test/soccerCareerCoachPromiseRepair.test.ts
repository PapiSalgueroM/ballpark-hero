import { beforeAll, describe, expect, it } from 'vitest';
import {
  acceptOffer, advanceProSeason, advanceYouthYear, applyEventChoice, dismissBallonDor, dismissDebut, dismissMoralDilemma,
  dismissNewspaper, dismissSocialMediaPhase, dismissSummary, dismissWorldCup, FALLBACK_CLUBS, initCareer, manualRetire,
  repairCareer, requestTransfer, requestTransferDecision, stayAtClub, type CareerState,
} from '@/lib/soccerCareerEngine';
import {
  acceptCoachPromiseRepair, chooseProgramme, coachPromiseRepairView, programmeEffects, programmePromiseBroken,
  settleSoccerProgramme,
} from '@/lib/soccerCareerProgramme';
import { setTransferBrief, transferBriefResult } from '@/lib/soccerCareerTransferBrief';

const clubs = FALLBACK_CLUBS;
const refusing = [0.9, 0.1, 0.2, 0.3, 0.25, 0.3, 0.4];
const agreedId = 'coach-repair:2029:Feyenoord';
const reload = (career: CareerState) => repairCareer(JSON.parse(JSON.stringify(career)) as CareerState);
const latest = (career: CareerState) => career.seasons.at(-1)!;

function trackRandom<T>(draw: (i: number) => number, run: () => T) {
  const real = Math.random, draws: number[] = [];
  Math.random = () => {
    const value = draw(draws.length);
    draws.push(value);
    return value;
  };
  try { return { result: run(), draws }; }
  finally { Math.random = real; }
}

function seeded<T>(seed: number, run: () => T) {
  return trackRandom(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }, run);
}

const noDraw = <T,>(run: () => T) => trackRandom(() => { throw new Error('Reading or accepting the offer must not draw'); }, run).result;
const requestWithRefusal = <T,>(run: () => T) => trackRandom(index => refusing[index % refusing.length], run);

function finishYear(career: CareerState, seed: number) {
  const handlers: Partial<Record<CareerState['phase'], (state: CareerState) => CareerState>> = {
    newspaper: state => dismissNewspaper(state, clubs), season_summary: state => dismissSummary(state, clubs),
    ballon_dor: state => dismissBallonDor(state, clubs), international_debut: state => dismissDebut(state, clubs),
    world_cup: state => dismissWorldCup(state, clubs), social_media_action: state => dismissSocialMediaPhase(state, clubs),
    moral_dilemma: state => dismissMoralDilemma(state, clubs), random_events: state => applyEventChoice(state, -1, clubs),
  };
  return seeded(seed, () => {
    let state = career;
    for (let step = 0; step < 16 && state.phase !== 'transfer_window'; step++) {
      const continueYear = handlers[state.phase];
      expect(continueYear, `the genuine season needs a handler for ${state.phase}`).toBeDefined();
      state = continueYear!(state);
    }
    expect(state.phase).toBe('transfer_window');
    return state;
  }).result;
}

let heldWindowBytes: string;
const windowAtBrokenPromise = (): CareerState => JSON.parse(heldWindowBytes) as CareerState;

beforeAll(() => {
  const overall = 73;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const youth = seeded(12208, () => initCareer('Coach Promise Proof', 'Wales', 'ST', '2020s', stats, overall, 2026, clubs, null, 88)).result;
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs)).result;
  expect(offers.phase).toBe('contract_offer');
  const feyenoord = offers.pendingOffers.find(offer => offer.club.name === 'Feyenoord')!;
  expect(feyenoord).toBeDefined();
  const signed = seeded(12310, () => acceptOffer(offers, feyenoord)).result;
  const firstSeason = seeded(15018, () => advanceProSeason(signed, clubs)).result;
  expect(latest(firstSeason)).toMatchObject({ year: 2028, club: 'Feyenoord', type: 'playing', leagueApps: 17 });
  const renewed = seeded(20733, () => stayAtClub(finishYear(firstSeason, 20732))).result;
  const originalPlan = chooseProgramme(renewed, 'promise', 'starter');
  expect(originalPlan.programme?.plan?.choices.promise).toBe('starter');
  const secondSeason = seeded(35011, () => advanceProSeason(originalPlan, clubs)).result;
  expect(latest(secondSeason)).toMatchObject({ year: 2029, club: 'Feyenoord', apps: 27, leagueApps: 25, injury: null,
    programme: { promise: 'broken', choices: { promise: 'starter' } } });
  const window = finishYear(secondSeason, 20734);
  expect(window).toMatchObject({ currentClub: 'Feyenoord', transferSituation: { type: 'no_interest' } });
  heldWindowBytes = JSON.stringify(window);
}, 20000);

describe('Soccer Career coach promise repair', () => {
  it('offers one same-club agreement from the genuine missed promise without altering old save bytes or draws', () => {
    const window = windowAtBrokenPromise();
    const original = JSON.stringify(window);
    const view = noDraw(() => coachPromiseRepairView(window));
    expect(view).toMatchObject({ status: 'available', id: agreedId, club: 'Feyenoord', previousYear: 2029,
      reviewYear: 2030, originalTarget: 26, originalAppearances: 25, revisedTarget: 18, reviewAppearances: null, waivesTransferGuarantee: false });
    expect(programmePromiseBroken(window)).toBe(true);
    expect(JSON.stringify(window)).toBe(original);
    expect(window.programme).not.toHaveProperty('coachRepair');
    const migrated = noDraw(() => reload(window));
    expect(coachPromiseRepairView(migrated)).toEqual(view);
    expect(migrated.programme).not.toHaveProperty('coachRepair');

    const agreed = noDraw(() => acceptCoachPromiseRepair(window));
    expect(JSON.stringify(window)).toBe(original);
    expect(agreed.seasons).toEqual(window.seasons);
    expect(agreed.morale).toBe(window.morale);
    expect(agreed.transferSituation).toEqual(window.transferSituation);
    expect(agreed.programme?.receipts).toEqual(window.programme?.receipts);
    const saved = noDraw(() => reload(agreed));
    expect(coachPromiseRepairView(saved)).toEqual({ ...view, status: 'agreed', waivesTransferGuarantee: true });
    expect(programmeEffects(saved).appsMult).toBe(1.08);
    expect(acceptCoachPromiseRepair(saved)).toBe(saved);
  });

  it.each([
    [18, 0, 'repaired', undefined, 3],
    [17, 0, 'missed', undefined, 0],
    [17, 2, 'excused', 'suspension', 0],
    [undefined, 0, 'excused', 'missing-evidence', 0],
  ] as const)('settles the boundary and availability at %s league apps and %s suspensions', (apps, suspensionMatches, status, reason, moraleDelta) => {
    const window = windowAtBrokenPromise();
    const realResult = seeded(41001, () => advanceProSeason(chooseProgramme(stayAtClub(window), 'promise', 'starter'), clubs)).result;
    const { programme: _olderReview, ...settled } = latest(realResult);
    const comparison = { ...settled, leagueApps: apps, suspensionMatches };
    const agreed = stayAtClub(reload(acceptCoachPromiseRepair(window)));
    const replay = { ...agreed, seasons: [...agreed.seasons, comparison] };
    noDraw(() => settleSoccerProgramme(replay, comparison));
    expect(coachPromiseRepairView(reload(replay))).toMatchObject({ id: agreedId, status, reviewAppearances: apps ?? null });
    expect(coachPromiseRepairView(replay)?.reason).toBe(reason);
    expect(replay.morale).toBe(agreed.morale + moraleDelta);
    const paid = JSON.stringify(replay);
    noDraw(() => settleSoccerProgramme(replay, comparison));
    expect(JSON.stringify(replay)).toBe(paid);
  });

  it.each([['plain', 'Liverpool'], ['brief', 'Newcastle']] as const)(
    'keeps the usual request draw in the %s path and waives only the prior guarantee', (path, opponent) => {
      const window = windowAtBrokenPromise();
      const prepared = path === 'brief' ? setTransferBrief(window, 'minutes') : window;
      const before = JSON.stringify(prepared);
      const original = requestWithRefusal(() => requestTransferDecision(prepared, clubs));
      expect(original.draws).toEqual(refusing);
      expect(original.result.transferSituation).toMatchObject({ type: 'request_result', offer: { club: { name: opponent } } });
      expect(JSON.stringify(prepared)).toBe(before);
      expect(original.result.programme).not.toHaveProperty('coachRepair');
      expect(noDraw(() => acceptCoachPromiseRepair(original.result))).toBe(original.result);

      const agreed = reload(noDraw(() => acceptCoachPromiseRepair(prepared)));
      expect(programmePromiseBroken(agreed)).toBe(false);
      const waived = requestWithRefusal(() => requestTransferDecision(agreed, clubs));
      expect(waived.draws).toEqual([0.9]);
      if (path === 'brief') {
        expect(transferBriefResult(waived.result)).toMatchObject({ status: 'no_interest', offer: null });
      } else {
        expect(waived.result).toMatchObject({ phase: 'playing', transferSituation: null });
      }
      const favorable = trackRandom(index => index === 0 ? 0.1 : refusing[index % refusing.length],
        () => requestTransferDecision(agreed, clubs));
      expect(favorable.result.transferSituation).toMatchObject({ type: 'request_result', offer: expect.any(Object) });
      expect(favorable.draws).toHaveLength(7);
    });

  it('counts the real next-season league appearances and applies one morale reward across reload and duplicate settlement', () => {
    const window = windowAtBrokenPromise();
    const agreed = stayAtClub(reload(acceptCoachPromiseRepair(window)));
    expect(coachPromiseRepairView(agreed)).toMatchObject({ status: 'agreed', waivesTransferGuarantee: false });
    expect(chooseProgramme(agreed, 'promise', 'starter')).toBe(agreed);
    const ordinary = chooseProgramme(stayAtClub(window), 'promise', 'starter');
    const baseline = seeded(41001, () => advanceProSeason(ordinary, clubs));
    const repaired = seeded(41001, () => advanceProSeason(agreed, clubs));
    expect(repaired.draws).toEqual(baseline.draws);
    const row = latest(repaired.result);
    expect(row).toMatchObject({ year: 2030, club: 'Feyenoord', leagueApps: 24, apps: 35, injury: null,
      programme: { promise: 'met', coachRepair: { id: agreedId, reviewAppearances: 24, status: 'repaired' } } });
    expect(latest(baseline.result)).toMatchObject({ leagueApps: row.leagueApps, apps: row.apps, programme: { promise: 'broken' } });
    expect(repaired.result.morale - baseline.result.morale).toBe(8);
    expect(latest(window).programme?.promise).toBe('broken');
    const saved = reload(repaired.result);
    const receipt = coachPromiseRepairView(saved);
    expect(receipt).toMatchObject({ status: 'repaired', id: agreedId, reviewAppearances: 24, waivesTransferGuarantee: false });
    const snapshot = JSON.stringify(saved);
    noDraw(() => settleSoccerProgramme(saved, latest(saved)));
    expect(JSON.stringify(saved)).toBe(snapshot);
    expect(saved.programme?.receipts.filter(report => report.year === 2030)).toHaveLength(1);
    expect(programmeEffects(saved).appsMult).toBe(1);
    expect(programmePromiseBroken(saved)).toBe(false);
    expect(acceptCoachPromiseRepair(saved)).toBe(saved);
  });

  it('uses the real injury-shortened result as excused without a morale charge or invented league games', () => {
    const window = windowAtBrokenPromise();
    const continuing = stayAtClub(reload(acceptCoachPromiseRepair(window)));
    const ordinary = chooseProgramme(stayAtClub(window), 'promise', 'starter');
    const baseline = seeded(41010, () => advanceProSeason(ordinary, clubs));
    const injured = seeded(41010, () => advanceProSeason(continuing, clubs));
    expect(injured.draws).toEqual(baseline.draws);
    expect(injured.result.morale).toBe(baseline.result.morale);
    expect(latest(injured.result)).toMatchObject({ year: 2030, leagueApps: 17, injury: 'Ruptured quad', injuryWeeks: 23,
      programme: { promise: 'excused', coachRepair: { id: agreedId, status: 'excused', reason: 'injury', reviewAppearances: 17 } } });
    expect(coachPromiseRepairView(reload(injured.result))).toMatchObject({ status: 'excused', reason: 'injury', reviewAppearances: 17 });
    expect(programmePromiseBroken(injured.result)).toBe(false);
  });

  it('restores the transfer guarantee after a real fit shortfall in the revised year without offering another repair', () => {
    const window = windowAtBrokenPromise();
    const agreed = stayAtClub(reload(acceptCoachPromiseRepair(window)));
    const heldOut: CareerState = { ...agreed, frozenOut: 1, contractYearsLeft: 4 };
    const next = seeded(41001, () => advanceProSeason(heldOut, clubs)).result;
    expect(latest(next)).toMatchObject({ year: 2030, club: 'Feyenoord', leagueApps: 6, apps: 12, injury: null,
      programme: { promise: 'broken', coachRepair: { id: agreedId, status: 'missed', reviewAppearances: 6 } } });
    const post = finishYear(reload(next), 20734);
    expect(coachPromiseRepairView(post)).toMatchObject({ status: 'missed', reviewYear: 2030, reviewAppearances: 6, waivesTransferGuarantee: false });
    expect(programmePromiseBroken(post)).toBe(true);
    expect(noDraw(() => acceptCoachPromiseRepair(post))).toBe(post);
    const request = requestWithRefusal(() => requestTransfer(post, clubs));
    expect(request.draws).toHaveLength(7);
    expect(request.result).toMatchObject({ type: 'request_result', offer: expect.any(Object) });
  });

  it('closes on a real departure and on retirement with the original club and no review appearances', () => {
    const window = windowAtBrokenPromise();
    const agreed = reload(acceptCoachPromiseRepair(window));
    const offered = trackRandom(index => index === 0 ? 0.1 : refusing[index % refusing.length],
      () => requestTransferDecision(agreed, clubs)).result;
    const request = offered.transferSituation;
    expect(request).toMatchObject({ type: 'request_result', offer: { club: { name: 'Liverpool' } } });
    if (request?.type !== 'request_result' || !request.offer) throw new Error('The real transfer request did not return an offer');
    const destination = request.offer;
    const moved = seeded(12310, () => acceptOffer(offered, destination)).result;
    expect(moved.currentClub).toBe('Liverpool');
    expect(programmeEffects(moved).appsMult).toBe(1);
    expect(programmePromiseBroken(moved)).toBe(false);
    expect(coachPromiseRepairView(reload(moved))).toMatchObject({ id: agreedId, club: 'Feyenoord', status: 'excused', reason: 'club-changed', reviewAppearances: null });
    const retired = seeded(12310, () => manualRetire(stayAtClub(agreed))).result;
    expect(retired.retired).toBe(true);
    expect(coachPromiseRepairView(reload(retired))).toMatchObject({ id: agreedId, club: 'Feyenoord', status: 'excused', reason: 'retired', reviewAppearances: null });
  });

  it('keeps the repair when adopting an earned role removes the last ordinary plan choice', () => {
    const window = windowAtBrokenPromise();
    const seniors = window.seasons.filter(season => season.type === 'playing');
    expect(seniors.map(season => [season.year, season.club])).toEqual([[2028, 'Feyenoord'], [2029, 'Feyenoord']]);
    let player: CareerState = { ...window, phase: 'playing', transferSituation: null, programme: undefined,
      seasons: window.seasons.filter(season => season.type === 'youth') };
    for (const { programme: _recorded, ...season } of seniors) {
      player = chooseProgramme(player, 'position', 'CF');
      if (season.year === 2029) player = chooseProgramme(player, 'promise', 'starter');
      player = { ...player, seasons: [...player.seasons, season] };
      settleSoccerProgramme(player, season);
    }
    expect(player.programme?.secondaryPosition?.position).toBe('CF');
    const reopened: CareerState = { ...player, phase: 'transfer_window', transferSituation: { type: 'no_interest' } };
    const agreed = stayAtClub(acceptCoachPromiseRepair(reopened));
    const beforeAdoption = chooseProgramme(agreed, 'position', 'CF');
    expect(beforeAdoption.programme?.plan?.choices).toEqual({ position: 'CF' });
    const adopted = noDraw(() => chooseProgramme(beforeAdoption, 'position', 'adopt'));
    expect(adopted.position).toBe('CF');
    expect(adopted.programme?.plan?.choices).toEqual({});
    expect(adopted.programme?.receipts).toEqual(beforeAdoption.programme?.receipts);
    expect(coachPromiseRepairView(reload(adopted))).toMatchObject({ status: 'agreed', id: agreedId });
    expect(programmeEffects(adopted).appsMult).toBe(1.08);
    const next = seeded(41001, () => advanceProSeason(adopted, clubs, true)).result;
    const season = latest(next);
    expect(season.leagueApps).toBeGreaterThanOrEqual(18);
    expect(coachPromiseRepairView(reload(next))).toMatchObject({ status: 'repaired', id: agreedId, reviewAppearances: season.leagueApps });
    expect(next.programme?.receipts.filter(receipt => receipt.year === 2030)).toHaveLength(1);
  });

  it('refuses stale or malformed saved agreements without surrendering the historical transfer guarantee', () => {
    for (const bad of [{ id: 'other' }, { reviewYear: 2031 }, { club: 'Liverpool' }, { originalAppearances: 24 }, { version: 2 }]) {
      const saved = acceptCoachPromiseRepair(windowAtBrokenPromise());
      const submitted = { ...saved.programme!.coachRepair!, ...bad };
      Object.assign(saved.programme!, { coachRepair: submitted });
      const restored = noDraw(() => reload(saved));
      const bytes = JSON.stringify(restored);
      expect(coachPromiseRepairView(restored)).toBeNull();
      expect(acceptCoachPromiseRepair(restored)).toBe(restored);
      expect(programmePromiseBroken(restored)).toBe(true);
      expect(programmeEffects(restored).appsMult).toBe(1);
      expect(JSON.stringify(restored)).toBe(bytes);
    }
  });

  it('does not infer a repair from missing league evidence, an availability issue or a different club', () => {
    for (const change of [{ leagueApps: undefined }, { leagueApps: 29 }, { injury: 'Hamstring' }, { suspensionMatches: 1 }, { club: 'Liverpool' }]) {
      const window = windowAtBrokenPromise();
      Object.assign(latest(window), change);
      const saved = reload(window);
      const before = JSON.stringify(saved);
      expect(noDraw(() => coachPromiseRepairView(saved))).toBeNull();
      expect(noDraw(() => acceptCoachPromiseRepair(saved))).toBe(saved);
      expect(programmePromiseBroken(saved)).toBe(true);
      expect(JSON.stringify(saved)).toBe(before);
    }
  });
});
