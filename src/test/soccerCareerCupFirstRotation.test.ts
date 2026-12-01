import { beforeAll, describe, expect, it } from 'vitest';
import { cupFor, readCupRun, type CupRunInput } from '@/lib/soccerCareerCup';
import { assessCupFirstRotation } from '@/lib/soccerCareerCupRotation';
import { readSeasonDerbies } from '@/lib/soccerCareerDerby';
import {
  acceptOffer, advanceProSeason, advanceYouthYear, applyEventChoice, cupFirstRotationView, dismissBallonDor, dismissDebut,
  dismissMoralDilemma, dismissNewspaper, dismissSocialMediaPhase, dismissSummary, dismissWorldCup, FALLBACK_CLUBS,
  initCareer, readCupFirstRotation, repairCareer, setCupFirstRotation, stayAtClub, type CareerState,
} from '@/lib/soccerCareerEngine';
import { chooseProgramme } from '@/lib/soccerCareerProgramme';
import { queueReducedRole } from '@/lib/soccerCareerRole';
import { managerTrust, squadNow } from '@/lib/soccerClubSquad';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';

const clubs = FALLBACK_CLUBS;
const reload = (career: CareerState) => repairCareer(JSON.parse(JSON.stringify(career)) as CareerState);
const latest = (career: CareerState) => career.seasons.at(-1)!;
const shortCup = 23001;
const longerCup = 1274149178;
const brokeLeg = 3349812767;

function noDraw<T>(run: () => T) {
  const old = Math.random;
  Math.random = () => { throw new Error('Reading or writing a preseason selection request must not draw'); };
  try { return run(); }
  finally { Math.random = old; }
}

function seeded<T>(seed: number, run: () => T) {
  const old = Math.random, tape: number[] = [];
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tape.push(seed);
    return seed / 4294967296;
  };
  try { return { result: run(), tape }; }
  finally { Math.random = old; }
}

let fringeSave: string;
const firstTeam = () => repairCareer(JSON.parse(fringeSave) as CareerState);
const withRequest = (career: CareerState) => reload(noDraw(() => setCupFirstRotation(career, clubs, true)));
const play = (career: CareerState, seed: number) => seeded(seed, () => advanceProSeason(career, clubs));

beforeAll(() => {
  const overall = 67;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const academy = seeded(2311597295, () => initCareer('Cup Route Proof', 'England', 'ST', '2020s', stats, overall, 2026, clubs, null, 88)).result;
  expect(academy.currentClub).toBe('Arsenal Youth');
  const window = seeded(12309, () => advanceYouthYear(academy, clubs)).result;
  expect(window.phase).toBe('contract_offer');
  const contract = window.pendingOffers.find(offer => offer.isHomegrown)!;
  expect(contract.club.name).toBe('Arsenal');
  const career = seeded(12310, () => acceptOffer(window, contract)).result;
  expect(career).toMatchObject({ currentClub: 'Arsenal', currentLeague: 'Premier League', overall: 71, age: 17, phase: 'playing' });
  expect(squadNow(career)).toMatchObject({ club: 'Arsenal', year: 2028 });
  expect(managerTrust(career, squadNow(career)!)).toMatchObject({ inPlans: false, frozen: false, label: 'Squad player', band: { min: 8, max: 18 } });
  fringeSave = JSON.stringify(career);
}, 20000);

describe('Soccer Career Cup Start Request', () => {
  it('arms, reloads and cancels one club-season request while leaving the unused save and random stream untouched', () => {
    const legacy = firstTeam();
    const original = JSON.stringify(legacy);
    const available = noDraw(() => cupFirstRotationView(legacy, clubs));
    expect(available).toMatchObject({ status: 'available', leagueMin: 8, leagueMax: 18, cup: 'FA Cup', maxExchanges: 2 });
    expect(noDraw(() => setCupFirstRotation(legacy, clubs, false))).toBe(legacy);
    expect(JSON.stringify(legacy)).toBe(original);
    expect(legacy).not.toHaveProperty('cupFirstRotation');

    const planned = withRequest(legacy);
    expect(JSON.stringify(legacy)).toBe(original);
    expect(planned.cupFirstRotation).toEqual({ version: 1, club: 'Arsenal', year: 2028, cup: 'FA Cup', leagueMin: 8, leagueMax: 18 });
    expect(noDraw(() => cupFirstRotationView(planned, clubs))).toMatchObject({ ...available, status: 'planned', canUndo: true });
    expect(noDraw(() => setCupFirstRotation(planned, clubs, true))).toBe(planned);
    const cancelled = noDraw(() => setCupFirstRotation(planned, clubs, false));
    expect(JSON.stringify(cancelled)).toBe(original);
    expect(play(cancelled, shortCup)).toEqual(play(legacy, shortCup));
  });

  it.each([
    [shortCup, 14, 7, 'Everton', 0, 3, false, 1],
    [longerCup, 25, 15, 'Derby County', 2, 1, true, 2],
  ] as const)('moves league appearances into the actual %s cup ties without adding to the annual total',
    (seed, total, league, opponent, goalsFor, goalsAgainst, home, expectedCount) => {
      const ordinary = play(firstTeam(), seed);
      const opted = play(withRequest(firstTeam()), seed);
      const before = latest(ordinary.result), after = latest(opted.result);
      expect(before).toMatchObject({ year: 2028, club: 'Arsenal', apps: total, leagueApps: league, injury: null });
      const run = readCupRun(before)!;
      expect(run.cup).toBe('FA Cup');
      expect(run.opening).toMatchObject({ opp: opponent, for: goalsFor, against: goalsAgainst, home });
      expect(readCupRun(after)).toEqual(run);
      expect(readCupFirstRotation(before)).toBeNull();
      expect(after).toMatchObject({ apps: total, leagueApps: league - expectedCount, goals: before.goals, assists: before.assists });
      expect(opted.tape).toEqual(ordinary.tape);
      const recorded = readCupFirstRotation(latest(reload(opted.result)))!;
      expect(recorded).toMatchObject({ status: 'selected', leaguePlacesExchanged: expectedCount, leagueAppsBefore: league });
      const opening = { stage: 'early', opponent, home, goalsFor, goalsAgainst };
      if (expectedCount === 1) {
        expect(run.stages).toHaveLength(1);
        expect(recorded.fixtures).toEqual([opening]);
      } else {
        const tie = run.stages.find(t => (t.stage === 'QF' || t.stage === 'SF') && t.opp && t.for !== undefined && t.against !== undefined)!;
        expect(tie).toBeDefined();
        expect(recorded.fixtures).toEqual([opening, { stage: tie.stage, opponent: tie.opp, home: tie.home ?? null,
          goalsFor: tie.for, goalsAgainst: tie.against }]);
      }
      const normalBoard = savedSeasonCompetitions(ordinary.result, before).find(cup => cup.id === 'domestic')!;
      const optedBoard = savedSeasonCompetitions(opted.result, after).find(cup => cup.id === 'domestic')!;
      expect(optedBoard.matches.filter((match, index) => match.note !== normalBoard.matches[index].note).map(match => match.opponent))
        .toEqual(recorded.fixtures.map(fixture => fixture.opponent));
      expect(opted.result.cupFirstRotation).toBeUndefined();
    });

  it('charges nothing when the real year stops for injury before a cup run', () => {
    const ordinary = play(firstTeam(), brokeLeg), opted = play(withRequest(firstTeam()), brokeLeg);
    const before = latest(ordinary.result), after = latest(opted.result);
    expect(opted.result.phase).toBe('rehab_choice');
    expect(after).toMatchObject({ year: 2028, club: 'Arsenal', injury: 'Broken leg', injurySevere: true, apps: 11, leagueApps: 9 });
    expect(readCupRun(after)).toBeNull();
    expect(after.leagueApps).toBe(before.leagueApps);
    expect(opted.tape).toEqual(ordinary.tape);
    expect(readCupFirstRotation(latest(reload(opted.result)))).toMatchObject({ status: 'unavailable', reason: 'injury', leaguePlacesExchanged: 0, fixtures: [] });
  });

  it('allocates the cup places before the league model chooses derby appearances', () => {
    const ordinary = play(firstTeam(), 657920295), opted = play(withRequest(firstTeam()), 657920295);
    const before = latest(ordinary.result), after = latest(opted.result);
    expect(before).toMatchObject({ apps: 20, leagueApps: 15 });
    expect(after).toMatchObject({ apps: 20, leagueApps: 13 });
    expect(readCupRun(after)).toEqual(readCupRun(before));
    expect(readCupFirstRotation(after)?.fixtures.map(tie => [tie.stage, tie.opponent])).toEqual([['early', 'West Brom'], ['QF', 'Man City']]);
    const oldChelsea = readSeasonDerbies(before).find(derby => derby.rival === 'Chelsea')!;
    const newChelsea = readSeasonDerbies(after).find(derby => derby.rival === 'Chelsea')!;
    expect(oldChelsea.meetings.map(meeting => meeting.played)).toEqual([true, true]);
    expect(newChelsea.meetings.map(meeting => meeting.played)).toEqual([false, false]);
    expect(newChelsea.meetings.map(meeting => [meeting.gf, meeting.ga])).toEqual(oldChelsea.meetings.map(meeting => [meeting.gf, meeting.ga]));
  });

  it('does not spend a league appearance after a real suspension is served', () => {
    const queuedBan = { ...firstTeam(), pendingSuspensionMatches: 2 };
    const normal = play(queuedBan, shortCup), withPlan = play(withRequest(queuedBan), shortCup);
    const base = latest(normal.result), after = latest(withPlan.result);
    expect(after).toMatchObject({ suspensionMatches: 2, apps: base.apps, leagueApps: base.leagueApps });
    expect(readCupRun(after)).toEqual(readCupRun(base));
    expect(readCupFirstRotation(latest(reload(withPlan.result)))).toMatchObject({ status: 'unavailable', reason: 'suspension', leaguePlacesExchanged: 0, fixtures: [] });
    expect(withPlan.tape).toEqual(normal.tape);
  });

  it('does not claim an interrupted year or override a new manager’s actual selection plan', () => {
    const interrupted = play({ ...withRequest(firstTeam()), matchFixBanned: 2 }, shortCup).result;
    expect(latest(interrupted)).toMatchObject({ club: 'BANNED', year: 2028, apps: 0 });
    expect(readCupFirstRotation(latest(reload(interrupted)))).toMatchObject({ status: 'unavailable', reason: 'interrupted', leaguePlacesExchanged: 0, fixtures: [] });
    const ordinary = play(queueReducedRole(firstTeam()), longerCup);
    const withPlan = play(queueReducedRole(withRequest(firstTeam())), longerCup);
    const after = latest(withPlan.result);
    expect(after).toMatchObject({ apps: latest(ordinary.result).apps, leagueApps: latest(ordinary.result).leagueApps,
      reducedRole: { plannedReduction: 4, outcome: 'served' } });
    expect(readCupFirstRotation(latest(reload(withPlan.result)))).toMatchObject({ status: 'unavailable', reason: 'selection-conflict', leaguePlacesExchanged: 0, fixtures: [] });
  });

  it('protects competing league plans in both directions and requires an eligible named cup and fringe player', () => {
    const base = firstTeam();
    const promise = chooseProgramme(base, 'promise', 'rotation');
    const bonus = chooseProgramme(base, 'bonuses', 'appearances');
    expect(promise.programme?.plan?.choices.promise).toBe('rotation');
    expect(bonus.programme?.plan?.choices.bonuses).toBe('appearances');
    for (const blocked of [promise, bonus, queueReducedRole(base), { ...base, overall: 95 }]) {
      expect(noDraw(() => setCupFirstRotation(blocked, clubs, true))).toBe(blocked);
    }
    expect(noDraw(() => setCupFirstRotation(base, clubs.filter(club => club.name === base.currentClub), true))).toBe(base);
    const armed = withRequest(base);
    expect(noDraw(() => chooseProgramme(armed, 'promise', 'starter'))).toBe(armed);
    expect(noDraw(() => chooseProgramme(armed, 'bonuses', 'appearances'))).toBe(armed);
    expect(chooseProgramme(armed, 'tactics', 'creator').cupFirstRotation).toEqual(armed.cupFirstRotation);
  });

  it('keeps later ineligibility undoable and leaves the ordinary league allocation in force', () => {
    const lifted = { overall: 90, pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
    for (const change of [lifted, { contractYearsLeft: 0 }]) {
      const planned = { ...withRequest(firstTeam()), ...change };
      expect(cupFirstRotationView(planned, clubs)).toMatchObject({ status: 'unavailable', canUndo: true });
      const cancelled = noDraw(() => setCupFirstRotation(planned, clubs, false));
      const ordinary = play(cancelled, longerCup), withPlan = play(planned, longerCup);
      const base = latest(ordinary.result), after = latest(withPlan.result);
      expect(after.leagueApps).toBe(base.leagueApps);
      expect(readCupRun(after)).toEqual(readCupRun(base));
      expect(readCupFirstRotation(latest(reload(withPlan.result)))).toMatchObject({ status: 'unavailable', reason: 'selection-conflict', leaguePlacesExchanged: 0 });
    }
  });

  it('limits the exchange to an actual unspent league place and a viable cup draw', () => {
    const planned = withRequest(firstTeam());
    const played = latest(play(firstTeam(), longerCup).result);
    const input: CupRunInput = { status: cupFor('England', played.year), club: played.club, year: played.year,
      won: played.domesticCup, chance: 0.25, clubs, goals: played.goals, apps: played.apps, includeOpening: true,
      seedKey: [planned.playerName, played.club, played.year, played.apps, played.goals, played.assists, played.rating].join('|') };
    const plan = planned.cupFirstRotation!;
    expect(noDraw(() => assessCupFirstRotation(plan, input, 0, undefined, true, false, false))).toMatchObject({ count: 0, reason: 'no-league-place' });
    expect(noDraw(() => assessCupFirstRotation(plan, input, 1, undefined, true, false, false))).toMatchObject({ count: 1, leagueAppsBefore: 1 });
    expect(noDraw(() => assessCupFirstRotation(plan, input, 3, 3, true, false, false))).toMatchObject({ count: 0, reason: 'no-league-place' });
    expect(noDraw(() => assessCupFirstRotation(plan, input, 4, 3, true, false, false))).toMatchObject({ count: 1, leagueAppsBefore: 4 });
    const shortPool = { ...input, clubs: clubs.filter(club => club.name === planned.currentClub) };
    expect(noDraw(() => assessCupFirstRotation(plan, shortPool, 1, undefined, true, false, false))).toMatchObject({ count: 0, reason: 'unavailable-cup' });
  });

  it('keeps opaque future data and refuses to spend a stale or cross-club request', () => {
    const planned = withRequest(firstTeam());
    const future = { ...planned.cupFirstRotation!, version: 2, later: 'preserved' };
    Object.assign(planned, { cupFirstRotation: future });
    const raw = reload(planned);
    const before = JSON.stringify(raw);
    expect(noDraw(() => setCupFirstRotation(raw, clubs, true))).toBe(raw);
    expect(noDraw(() => setCupFirstRotation(raw, clubs, false))).toBe(raw);
    expect(JSON.stringify(raw)).toBe(before);
    const futureYear = play(raw, shortCup).result;
    expect(futureYear.cupFirstRotation).toEqual(future);
    expect(readCupFirstRotation(latest(futureYear))).toBeNull();

    const normal = play(firstTeam(), shortCup);
    for (const mismatch of [{ year: 2029 }, { club: 'Everton' }]) {
      const stale = withRequest(firstTeam());
      Object.assign(stale.cupFirstRotation!, mismatch);
      const played = play(reload(stale), shortCup);
      expect(played.tape).toEqual(normal.tape);
      expect(latest(played.result).leagueApps).toBe(latest(normal.result).leagueApps);
      expect(readCupRun(latest(played.result))).toEqual(readCupRun(latest(normal.result)));
      expect(readCupFirstRotation(latest(played.result))).toBeNull();
      expect(played.result.cupFirstRotation).toBeUndefined();
    }
  });

  it('does not carry an invalid future request into the year it would have matched', () => {
    const stale = withRequest(firstTeam());
    stale.cupFirstRotation!.year = 2029;
    const continueAtArsenal = (season: CareerState) => seeded(23003, () => {
      const next: Partial<Record<CareerState['phase'], (state: CareerState) => CareerState>> = {
        newspaper: dismissNewspaper, season_summary: state => dismissSummary(state, clubs), ballon_dor: state => dismissBallonDor(state, clubs),
        international_debut: state => dismissDebut(state, clubs), world_cup: state => dismissWorldCup(state, clubs),
        social_media_action: state => dismissSocialMediaPhase(state, clubs),
        moral_dilemma: state => dismissMoralDilemma(state, clubs), random_events: state => applyEventChoice(state, -1, clubs), transfer_window: stayAtClub,
      };
      let resume = reload(season);
      for (let step = 0; step < 12 && resume.phase !== 'playing'; step++) {
        const action = next[resume.phase];
        expect(action, `Resume the actual ${resume.phase} screen`).toBeDefined();
        resume = action!(resume);
      }
      expect(resume).toMatchObject({ phase: 'playing', currentClub: 'Arsenal' });
      expect(latest(resume).year).toBe(2028);
      return resume;
    }).result;
    const ordinary = continueAtArsenal(play(firstTeam(), shortCup).result);
    const resumed = continueAtArsenal(play(reload(stale), shortCup).result);
    expect(cupFirstRotationView(ordinary, clubs)).toMatchObject({ status: 'available', year: 2029 });
    expect(cupFirstRotationView(resumed, clubs)).toEqual(cupFirstRotationView(ordinary, clubs));
    const normal = play(ordinary, longerCup), after = play(resumed, longerCup);
    expect(latest(after.result)).toMatchObject({ year: 2029, club: 'Arsenal', type: 'playing' });
    expect(after).toEqual(normal);
    const freshlyArmed = play(withRequest(ordinary), longerCup).result;
    expect(readCupFirstRotation(latest(freshlyArmed))).toMatchObject({ status: 'selected' });
  });

  it('fails closed when a restored receipt changes a scored opponent or no longer balances actual appearances', () => {
    const played = play(withRequest(firstTeam()), longerCup).result;
    const actual = readCupFirstRotation(latest(reload(played)))!;
    expect(actual.leaguePlacesExchanged).toBe(2);
    for (const change of [{ leaguePlacesExchanged: 1 }, { leagueAppsBefore: 34 },
      { fixtures: [actual.fixtures[0], actual.fixtures[0]] },
      { fixtures: [{ ...actual.fixtures[0], opponent: 'Everton' }, actual.fixtures[1]] },
      { fixtures: [{ ...actual.fixtures[0], goalsFor: 19 }, actual.fixtures[1]] }]) {
      const edited = reload(played);
      Object.assign(latest(edited).cupFirstRotation!, change);
      expect(noDraw(() => readCupFirstRotation(latest(reload(edited))))).toBeNull();
    }
    const later = readCupRun(latest(played))!.stages.find(tie => tie.stage === 'SF')!;
    expect(later.opp).toBeDefined();
    const replaced = reload(played);
    latest(replaced).cupFirstRotation!.fixtures[1] = { stage: 'SF', opponent: later.opp!, home: later.home ?? null,
      goalsFor: later.for!, goalsAgainst: later.against! };
    expect(readCupFirstRotation(latest(reload(replaced)))).toBeNull();
  });
});
