import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  championsLeagueScorerRace, completedChampionsLeagueScorerAward, engineRegistrations, evalWorldUcl, finishSeason, loadCareer, playNextEntry, REAL_LEAGUES,
  restoreEngineRegistrations, resumeMatch, saveCareer, startCareer, startNextSeason, uclHolderOf, worldRosterFor,
  worldUclNightsDone,
  type CareerState, type MatchWeekReport,
} from './clubManager';
import { joinClubNow } from './clubManagerCalendar';
import { ensureEraRosters } from './clubManagerEras';
import { turnOnNoSack } from './clubManagerStart';
import { UCL_GROUP_LEDGER } from './clubManagerUclGroups';
import { serializeParkedCareer } from './clubManagerParkedSave';
import { recordWorldRosterTransfer, worldRosterOwner } from './clubManagerWorldRoster';
import { HISTORIC_2005_CUP_ROSTERS } from '@/data/clubManagerHistoricCupRosters';
import { ERA2005_ROSTERS } from '@/data/clubManagerEra2005';
import { OPENING_2026_CUP_SCORERS } from '@/data/clubManagerOpening2026CupScorers';
import { CM_ROSTERS } from '@/data/clubManagerRosters';

const BRUGGE = 115366;
const MADRID = 116137;

// Old saves still use the managed groups. The daily start keeps that same calendar without world competitions.
const legacyStart = (club: string, seed: number) => tape(seed,
  () => startCareer(club, 'now', undefined, undefined, undefined, null, { noWorldComps: true })).value;

function tape<T>(seed: number, run: () => T) {
  const original = Math.random;
  const draws: number[] = [];
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(seed ^ seed >>> 15, seed | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    const roll = ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
    draws.push(roll);
    return roll;
  };
  try { return { value: run(), draws }; } finally { Math.random = original; }
}

function next(state: CareerState, seed: number) {
  const through = state.week + 1;
  const play = (from: CareerState) => playNextEntry(from, { skipHalftime: true, untilWeek: through });
  const first = tape(seed + through, () => play(state));
  if (first.value.kind !== 'window' || first.value.state.week > state.week) return first;
  const second = tape(seed + through + 0x1000000, () => play(first.value.state));
  return { value: second.value, draws: [...first.draws, ...second.draws] };
}

function playTo(state: CareerState, seed: number, week: number) {
  const draws: number[] = [];
  const reports: MatchWeekReport[] = [];
  while (state.week < week) {
    const step = next(state, seed);
    if (step.value.state.week <= state.week) throw new Error(`Champions League fixture stalled at week ${state.week}`);
    state = step.value.state;
    draws.push(...step.draws);
    if (step.value.report) reports.push(step.value.report);
  }
  return { state, reports, draws };
}

function expectReconciled(state: CareerState, count: number, goals: number) {
  const modern = state.worldComps?.ucl?.me ? evalWorldUcl(state) : null;
  const scores = modern
    ? modern.nights.slice(0, modern.nightsDone).flatMap(night => night.fixtures.map(({ hg, ag }) => [hg!, ag!]))
    : [...Object.values(state.pairResults?.[UCL_GROUP_LEDGER] ?? {}), ...(state.uclBracket ?? []).flatMap(tie => tie.leg1 || tie.leg2
      ? [tie.leg1, tie.leg2].flatMap(leg => leg ? [[leg.homeGoals, leg.awayGoals]] : [])
      : tie.homeGoals !== null && tie.awayGoals !== null ? [[tie.homeGoals, tie.awayGoals]] : [])];
  expect(scores).toHaveLength(count);
  expect(scores.reduce((total, [home, away]) => total + home + away, 0)).toBe(goals);
  const ledger = scorerLedger(state);
  expect(ledger).toBeDefined();
  if (modern) expect(ledger?.nights).toBe(modern.nightsDone);
  const pendingLegacyCredits = state.worldComps?.ucl?.me ? 0 : state.uclScorers?.firstLeg?.credits.length ?? 0;
  expect(ledger!.players.reduce((total, row) => total + row[3],
    ledger!.ownGoals + ledger!.unresolved + pendingLegacyCredits)).toBe(goals);
}

function madridBeforeFinal() {
  const madrid = tape(MADRID, () => startCareer('Real Madrid')).value;
  // The seeded second leg against Dortmund sends Madrid through the modern quarter-final.
  const quarterReturn = playTo(madrid, MADRID, 59).state;
  const semiFinalists = next(quarterReturn, 116139).value.state;
  const before = playTo(semiFinalists, MADRID, 70).state;
  expect(evalWorldUcl(before, 17)?.nights[16]).toMatchObject({ stage: 'F',
    fixtures: [expect.objectContaining({ home: 'Real Madrid', away: 'Bayern Munich' })] });
  return before;
}

function scorerLedger(state: CareerState) {
  return state.worldComps?.ucl?.me ? state.worldComps.ucl.scorers : state.uclScorers;
}

function goalsFor(state: CareerState, club: string, name: string) {
  return scorerLedger(state)?.players.filter(([, player, team]) => player === name && team === club)
    .reduce((goals, row) => goals + row[3], 0) ?? 0;
}

function scoreOnly(state: CareerState): CareerState {
  const older = JSON.parse(JSON.stringify(state)) as CareerState;
  delete older.uclScorers;
  delete older.worldComps?.ucl?.scorers;
  return older;
}

function withoutWatchedScorers(state: CareerState): CareerState {
  const older = JSON.parse(JSON.stringify(state)) as CareerState;
  delete older.worldComps?.ucl?.scorers;
  return older;
}

function watchedComparisonState(state: CareerState): CareerState {
  const copy = withoutWatchedScorers(state);
  // These two sequences belong to the running module, so interleaving two careers changes only their ordinals.
  for (const [index, message] of copy.inbox.entries()) {
    message.id = message.id.replace(/^(msg-\d+-\d+)-\d+$/, (_id, prefix) => prefix + '-' + index);
  }
  const question = copy.press?.pending;
  if (question) question.id = question.id.replace(/^(pq-\d+-\d+)-\d+$/, '$1-0');
  return copy;
}

function expectWatchedScorersReconciled(state: CareerState, nights: number, matches: number) {
  const played = evalWorldUcl(state)!;
  expect(played.nightsDone).toBe(nights);
  const settled = played.nights.slice(0, nights).flatMap(night => night.fixtures);
  expect(settled).toHaveLength(matches);
  expect(settled.every(fixture => Number.isInteger(fixture.hg) && Number.isInteger(fixture.ag))).toBe(true);
  const goals = settled.reduce((total, fixture) => total + fixture.hg! + fixture.ag!, 0);
  const ledger = state.worldComps?.ucl?.scorers;
  expect(ledger).toMatchObject({ v: 1, nights });
  expect(ledger!.players.reduce((total, row) => total + row[3], ledger!.ownGoals + ledger!.unresolved)).toBe(goals);
  expect(ledger!.players.every(([, , club]) => club !== state.clubName)).toBe(true);
  expect(ledger!.players.length).toBeGreaterThan(0);
}

function decisiveMadridFinal() {
  const before = madridBeforeFinal();
  const kickoff = tape(MADRID + before.week + 1, () => playNextEntry(before)).value;
  const paused = kickoff.state;
  const live = paused.live;
  expect(kickoff.kind).toBe('halftime');
  const ledger = scorerLedger(before);
  if (!live || !ledger) throw new Error('The final must have a settled tournament prefix and a live first half');
  const scorer = paused.squad.find(player => player.name === 'Jude Bellingham' && live.startXi.includes(player.id));
  if (!scorer) throw new Error('Jude Bellingham must start the final');
  // Hold the result decisive even when earlier AI goals lacked named scorers.
  const goals = 1 + ledger.players.reduce((highest, player) => Math.max(highest, player[3]), 0) + ledger.unresolved;
  live.myGoals = goals;
  live.oppGoals = 0;
  live.h1My = Array.from({ length: goals }, (_, i) => ({ id: scorer.id, name: scorer.name, minute: i % 45 + 1 }));
  live.h1Opp = [];
  live.h2Drawn = true;
  live.h2My = [];
  live.h2Opp = [];

  const final = tape(MADRID + 0xa00, () => resumeMatch(paused)).value.state;
  expect(uclHolderOf(final)).toBe('Real Madrid');
  const awardedGoals = goalsFor(before, 'Real Madrid', scorer.name) + goals;
  const award = [{ name: scorer.name, club: 'Real Madrid', goals: awardedGoals }];
  expect(championsLeagueScorerRace(final)).toMatchObject({ status: 'winner', leaders: award });
  return { final, award };
}

describe('Owned Champions League scorer settlement', () => {
  const registrations = engineRegistrations();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1791633600000);
  });

  afterEach(() => {
    restoreEngineRegistrations(registrations);
    localStorage.clear();
    vi.useRealTimers();
  });

  it('records the managed opener and the rest of the modern Champions League matchday', () => {
    const fresh = tape(BRUGGE, () => startCareer('Club Brugge')).value;
    const before = playTo(fresh, BRUGGE, 3).state;
    const opener = next(before, 115454).value;
    expect(opener.report).toMatchObject({
      competition: 'uclGroup', home: 'LASK', away: 'Club Brugge', homeGoals: 1, awayGoals: 2,
      myScorers: [expect.objectContaining({ name: 'Romeo Vermant', minute: 9 }),
        expect.objectContaining({ name: 'Nicolò Tresoldi', minute: 13, penalty: true })],
    });
    expect(opener.state.worldComps?.ucl).toMatchObject({ f: 'l36', me: 'Club Brugge' });
    expect(scorerLedger(opener.state)?.nights).toBe(1);
    expect(goalsFor(opener.state, 'Club Brugge', 'Romeo Vermant')).toBe(1);
    expect(goalsFor(opener.state, 'Club Brugge', 'Nicolò Tresoldi')).toBe(1);
    expect(scorerLedger(opener.state)?.players.some(([, , club]) => !['Club Brugge', 'LASK'].includes(club))).toBe(true);
    expectReconciled(opener.state, 18, 51);
  });

  it('starts a pristine older draw whose other groups are created at the opening whistle', () => {
    const legacy = playTo(legacyStart('Club Brugge', BRUGGE), BRUGGE, 3).state;
    delete legacy.uclWorld;
    const loaded = loadCareer(JSON.stringify(legacy))!;
    expect(loaded.uclGroup?.matchday).toBe(0);
    expect(loaded.uclWorld).toBeUndefined();

    const tracked = next(loaded, BRUGGE);
    // Keep normal career kickoff rules active while holding scorer recording off.
    const disabled = { ...loaded, uclScorers: null as unknown as CareerState['uclScorers'] };
    const control = next(disabled, BRUGGE);
    expect(tracked.draws).toEqual(control.draws);
    expect(tracked.value.report).toEqual(control.value.report);
    expect(scoreOnly(tracked.value.state)).toEqual(scoreOnly(control.value.state));
    expect(tracked.value.state.uclWorld).toHaveLength(7);
    expect(control.value.state.uclScorers).toBeNull();

    const actualGoals = Object.values(tracked.value.state.pairResults?.[UCL_GROUP_LEDGER] ?? {})
      .reduce((total, [home, away]) => total + home + away, 0);
    expect(actualGoals).toBeGreaterThan(tracked.value.report!.homeGoals + tracked.value.report!.awayGoals);
    expect(tracked.value.state.uclScorers?.nights).toBe(1);
    const { home, away } = tracked.value.report!;
    expect(tracked.value.state.uclScorers?.players.some(([, , club]) => club !== home && club !== away)).toBe(true);
    expectReconciled(tracked.value.state, 16, actualGoals);
    expect(championsLeagueScorerRace(tracked.value.state).status).toBe('racing');
  });

  it('keeps an older campaign score-only when its background groups need a midseason rebuild', () => {
    const legacy = scoreOnly(playTo(legacyStart('Club Brugge', BRUGGE), BRUGGE, 6).state);
    delete legacy.uclWorld;
    const loaded = loadCareer(JSON.stringify(legacy))!;
    expect(loaded.uclGroup?.matchday).toBe(1);

    const resumed = next(loaded, BRUGGE).value;
    expect(resumed.report?.competition).toBe('uclGroup');
    expect(resumed.state.uclGroup?.matchday).toBe(2);
    expect(resumed.state.uclWorld).toHaveLength(7);
    expect(resumed.state.uclScorers).toBeUndefined();
    expect(championsLeagueScorerRace(resumed.state)).toMatchObject({ status: 'unavailable', leaders: [] });
  });

  it('reopens an old watched draw without opening a scorer ledger', () => {
    const observer = tape(BRUGGE, () => startCareer('Everton')).value;
    expect(observer.uclGroup).toBeNull();
    expect(observer.worldComps?.ucl?.clubs).toHaveLength(36);
    const legacy = playTo(observer, BRUGGE, 3).state;
    delete legacy.worldComps!.ucl;
    const reopened = loadCareer(JSON.stringify(legacy))!;
    expect(reopened.worldComps?.ucl).toEqual(withoutWatchedScorers(observer).worldComps?.ucl);

    const skipped = next(reopened, BRUGGE).value.state;
    expect(skipped.uclGroup).toBeNull();
    expect(skipped.worldComps?.ucl).toEqual(reopened.worldComps?.ucl);
    expect(skipped.uclScorers).toBeUndefined();
    expect(championsLeagueScorerRace(skipped)).toMatchObject({ status: 'unavailable', leaders: [] });
  });

  it('records a new Chelsea spectator edition from its first night without changing the football', () => {
    // Adjacent to the existing 0x1503a spectator replay, with a settled winner despite two unresolved goals.
    const seed = 0x1503b;
    const quick = { skipHalftime: true, noCoach: true };
    let tracked = turnOnNoSack(tape(seed, () => startCareer('Chelsea')).value)!;
    expect(tracked.uclGroup).toBeNull();
    expect(tracked.worldComps?.ucl?.clubs).toHaveLength(36);
    expect(tracked.worldComps?.ucl?.me).toBeUndefined();
    expect(tracked.worldComps?.ucl?.scorers).toMatchObject({ v: 1, nights: 0, players: [] });
    expect(championsLeagueScorerRace(tracked).status).toBe('ahead');
    let scoreOnlySave = withoutWatchedScorers(tracked);
    let first = false, loaded = false;
    for (let index = 0; tracked.week < tracked.calendar.length && index < 160; index++) {
      const nextSeed = seed + index + 1;
      const scored = tape(nextSeed, () => playNextEntry(tracked, quick));
      const legacy = tape(nextSeed, () => playNextEntry(scoreOnlySave, quick));
      expect(scored.draws).toEqual(legacy.draws);
      expect(scored.value.report).toEqual(legacy.value.report);
      tracked = scored.value.state;
      scoreOnlySave = legacy.value.state;
      expect(tracked.week).toBe(scoreOnlySave.week);
      const nights = worldUclNightsDone(tracked);
      if (nights === 1 && !first) {
        expectWatchedScorersReconciled(tracked, 1, 18);
        first = true;
      }
      if (nights === 4 && !loaded) {
        expectWatchedScorersReconciled(tracked, 4, 72);
        expect(championsLeagueScorerRace(tracked)).toMatchObject({ status: 'racing', leaders: [] });
        const beforeRead = JSON.stringify(tracked.worldComps!.ucl!.scorers);
        expect(championsLeagueScorerRace(tracked)).toEqual(championsLeagueScorerRace(tracked));
        expect(JSON.stringify(tracked.worldComps!.ucl!.scorers)).toBe(beforeRead);
        expect(evalWorldUcl(tracked)).toEqual(evalWorldUcl(scoreOnlySave));
        expect(watchedComparisonState(tracked)).toEqual(watchedComparisonState(scoreOnlySave));
        expect(saveCareer(tracked)).toBe(true);
        tracked = loadCareer()!;
        scoreOnlySave = loadCareer(JSON.stringify(scoreOnlySave))!;
        expect(JSON.stringify(tracked.worldComps!.ucl!.scorers)).toBe(beforeRead);
        expect(scoreOnlySave.worldComps?.ucl?.scorers).toBeUndefined();
        loaded = true;
      }
    }

    expect(first && loaded).toBe(true);
    expect(tracked.week).toBe(tracked.calendar.length);
    expectWatchedScorersReconciled(tracked, 17, 189);
    expect(evalWorldUcl(tracked)).toEqual(evalWorldUcl(scoreOnlySave));
    expect(evalWorldUcl(tracked)).toMatchObject({ done: true, winner: 'Real Madrid', runnerUp: 'Manchester United' });
    expect(watchedComparisonState(tracked)).toEqual(watchedComparisonState(scoreOnlySave));
    expect(scoreOnlySave.worldComps?.ucl?.scorers).toBeUndefined();
    expect(championsLeagueScorerRace(scoreOnlySave)).toMatchObject({ status: 'unavailable', leaders: [] });
    expect(completedChampionsLeagueScorerAward(scoreOnlySave)).toBeUndefined();
    expect(tape(seed + 100, () => finishSeason(scoreOnlySave)).value.summary.uclScorerAward).toBeUndefined();

    const award = [{ name: 'Kylian Mbappé', club: 'Real Madrid', goals: 14 }];
    expect(championsLeagueScorerRace(tracked)).toMatchObject({ status: 'winner', unresolved: 2, leaders: award });
    expect(completedChampionsLeagueScorerAward(tracked)).toEqual(award);
    const reviewed = tape(seed + 100, () => finishSeason(tracked)).value;
    expect(reviewed.summary.uclScorerAward).toEqual(award);
    expect(reviewed.state.history.filter(row => row.season === tracked.season && row.uclScorerAward))
      .toMatchObject([{ club: 'Chelsea', uclScorerAward: award }]);
    const directRollover = tape(seed + 101, () => startNextSeason(tracked)).value;
    const archived = directRollover.unreviewedUclScorerAwards?.filter(row => row.season === tracked.season) ?? [];
    expect(archived).toEqual([{ season: tracked.season, club: 'Chelsea', winners: award }]);
    if (directRollover.worldComps?.ucl) {
      expect(directRollover.worldComps.ucl).toMatchObject({
        s: directRollover.season, scorers: { v: 1, nights: 0, players: [] },
      });
    }

    // Preserve the real competition goal totals while making the same leading player's credit uncertain.
    const uncertain = JSON.parse(JSON.stringify(tracked)) as CareerState;
    const tally = uncertain.worldComps!.ucl!.scorers!;
    const top = tally.players.find(([, name, club]) => name === award[0].name && club === award[0].club)!;
    const disputed = top[3] - 1;
    top[3] -= disputed;
    tally.unresolved += disputed;
    expectWatchedScorersReconciled(uncertain, 17, 189);
    expect(championsLeagueScorerRace(uncertain)).toMatchObject({ status: 'undecided', leaders: [] });
    expect(completedChampionsLeagueScorerAward(uncertain)).toBeUndefined();
    expect(tape(seed + 100, () => finishSeason(uncertain)).value.summary.uclScorerAward).toBeUndefined();
    tally.unresolved++;
    expect(championsLeagueScorerRace(uncertain)).toMatchObject({ status: 'unavailable', rows: [], leaders: [] });
  }, 30000);

  it('settles all 189 matches after Club Brugge leaves at the league phase', () => {
    const brugge = tape(BRUGGE, () => startCareer('Club Brugge')).value;
    const exit = playTo(brugge, BRUGGE, 36).state;
    expect(exit).toMatchObject({ uclKoRound: 'out', uclExit: 'group' });
    expect(scorerLedger(exit)?.nights).toBe(8);
    expectReconciled(exit, 144, 381);
    const own = scorerLedger(exit)?.players.filter(([, , club]) => club === 'Club Brugge');

    const beforeAI = playTo(exit, BRUGGE, 38).state;
    expect(scorerLedger(beforeAI)).toEqual(scorerLedger(exit));
    const playOff = next(beforeAI, BRUGGE).value;
    expect(playOff.report).toBeUndefined();
    expect(scorerLedger(playOff.state)?.nights).toBe(9);
    expectReconciled(playOff.state, 152, 400);

    const finished = playTo(playOff.state, BRUGGE, 67).state;
    const tournament = evalWorldUcl(finished);
    expect(tournament).toMatchObject({ done: true, winner: 'PSG', runnerUp: 'Lille' });
    expect(tournament?.nights[16]?.fixtures).toEqual([{ home: 'PSG', away: 'Lille', hg: 3, ag: 1 }]);
    expect(scorerLedger(finished)?.nights).toBe(17);
    expect(scorerLedger(finished)?.players.filter(([, , club]) => club === 'Club Brugge')).toEqual(own);
    expectReconciled(finished, 189, 498);
  });

  it('fills only anonymous LASK goals from verified players available in the opening season', () => {
    const madrid = tape(MADRID, () => startCareer('Real Madrid')).value;
    const pending = playTo(madrid, MADRID, 14).state;
    const verified = OPENING_2026_CUP_SCORERS.get('LASK')!.map(player => player.name);
    const goneNames = [...pending.goneNames, ...verified];
    const control = next({ ...pending, goneNames }, MADRID);
    const tracked = next(pending, MADRID);
    const results = evalWorldUcl(tracked.value.state);
    expect(results?.nights[2]?.fixtures).toContainEqual({ home: 'AC Milan', away: 'LASK', hg: 0, ag: 2 });
    expect(results).toEqual(evalWorldUcl(control.value.state));
    expect(tracked.draws).toEqual(control.draws);
    expect(tracked.value.report).toEqual(control.value.report);
    const ledger = scorerLedger(tracked.value.state)!;
    const controlLedger = scorerLedger(control.value.state)!;
    expect(ledger.players).toContainEqual([JSON.stringify(['now', 'LASK', 'Samuel Adeniran']), 'Samuel Adeniran', 'LASK', 1]);
    expect(goalsFor(pending, 'LASK', 'Samuel Adeniran')).toBe(0);
    expect(goalsFor(tracked.value.state, 'LASK', 'Sasa Kalajdzic')).toBe(goalsFor(pending, 'LASK', 'Sasa Kalajdzic') + 1);
    expect(ledger.players.filter(([, name]) => name !== 'Samuel Adeniran')).toEqual(controlLedger.players);
    expect(ledger).toMatchObject({ unresolved: 0, ownGoals: 3 });
    expect(controlLedger).toMatchObject({ unresolved: 1, ownGoals: 3 });
    expect(scorerLedger(loadCareer(serializeParkedCareer(tracked.value.state))!)).toEqual(ledger);
    expect(scorerLedger(loadCareer(serializeParkedCareer(control.value.state))!)).toEqual(controlLedger);
  });

  it('credits a verified LASK defender when an anonymous centre-back scores', () => {
    const roma = tape(MADRID, () => startCareer('Roma')).value;
    const pending = playTo(roma, MADRID, 22).state;
    const settled = next(pending, MADRID).value.state;
    expect(evalWorldUcl(settled)?.nights[4]?.fixtures).toContainEqual({ home: 'Feyenoord', away: 'LASK', hg: 1, ag: 1 });
    const name = 'Andrés Andrade';
    expect(OPENING_2026_CUP_SCORERS.get('LASK')).toContainEqual({ name, line: 'DEF' });
    expect(scorerLedger(settled)?.players).toContainEqual([
      JSON.stringify(['now', 'LASK', name]), name, 'LASK', goalsFor(pending, 'LASK', name) + 1,
    ]);
  });

  it('keeps the opening cup additions separate from playable modern roster names', () => {
    const identity = (name: string) => name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    const playable = new Set(Object.values(CM_ROSTERS).flatMap(roster => roster.map(player => identity(player.n))));
    const additions = [...OPENING_2026_CUP_SCORERS.values()].flatMap(pool => pool.map(player => identity(player.name)));
    expect(OPENING_2026_CUP_SCORERS.get('LASK')).toHaveLength(6);
    expect(new Set(additions).size).toBe(additions.length);
    expect(additions.filter(name => playable.has(name))).toEqual([]);
  });

  it('keeps the Aston Villa first-leg credits through active and parked reloads without changing either leg', () => {
    const madrid = tape(MADRID, () => startCareer('Real Madrid')).value;
    const before = playTo(madrid, MADRID, 42).state;
    const tracked = next(before, MADRID);
    const control = next(scoreOnly(before), MADRID);
    expect(tracked.draws).toEqual(control.draws);
    expect(tracked.value.report).toEqual(control.value.report);
    expect(tracked.value.report).toMatchObject({
      home: 'Real Madrid', away: 'Aston Villa', homeGoals: 1, awayGoals: 0, tie: { leg: 1 },
      myScorers: [expect.objectContaining({ name: 'Rodrygo', minute: 43 })],
      oppScorers: [],
    });
    const first = tracked.value.state;
    expect(scorerLedger(first)?.nights).toBe(9);
    const firstTie = evalWorldUcl(first)?.ties.find(tie => tie.round === 'PO' && tie.home === 'Real Madrid');
    expect(firstTie).toMatchObject({ away: 'Aston Villa', leg1: [1, 0] });
    expect(firstTie?.winner).toBeUndefined();
    expect(evalWorldUcl(first)).toEqual(evalWorldUcl(control.value.state));
    expect(goalsFor(first, 'Real Madrid', 'Rodrygo')).toBe(goalsFor(before, 'Real Madrid', 'Rodrygo') + 1);
    expectReconciled(first, 152, 405);
    expect(saveCareer(first)).toBe(true);
    const active = loadCareer();
    const parkedRaw = serializeParkedCareer(first);
    expect(JSON.parse(parkedRaw).saveVersion).toBe('parked-pairs-1');
    const parked = loadCareer(parkedRaw);
    expect(scorerLedger(active!)).toEqual(scorerLedger(first));
    expect(scorerLedger(parked!)).toEqual(scorerLedger(first));
    const snapshot = JSON.stringify(scorerLedger(first));
    const preview = championsLeagueScorerRace(first);
    expect(preview.status).toBe('racing');
    expect(preview.rows.find(row => row.club === 'Real Madrid' && row.name === 'Rodrygo')?.goals)
      .toBe(goalsFor(before, 'Real Madrid', 'Rodrygo') + 1);
    expect(championsLeagueScorerRace(active!)).toEqual(preview);
    expect(championsLeagueScorerRace(parked!)).toEqual(preview);
    expect(JSON.stringify(scorerLedger(first))).toBe(snapshot);
    expect(scorerLedger(first)?.nights).toBe(9);

    const resumed = playTo(active!, MADRID, 46);
    const alternate = playTo(parked!, MADRID, 46);
    const older = loadCareer(JSON.stringify(control.value.state));
    const scoreOnlyResumed = playTo(older!, MADRID, 46);
    expect(resumed.draws).toEqual(alternate.draws);
    expect(resumed.draws).toEqual(scoreOnlyResumed.draws);
    expect(resumed.reports).toEqual(alternate.reports);
    expect(resumed.reports).toEqual(scoreOnlyResumed.reports);
    expect(resumed.reports.at(-1)).toMatchObject({
      home: 'Aston Villa', away: 'Real Madrid', homeGoals: 1, awayGoals: 2,
      tie: { leg: 2, aggMine: 3, aggTheirs: 1, through: true },
    });
    expect(evalWorldUcl(resumed.state)).toEqual(evalWorldUcl(scoreOnlyResumed.state));
    expect(scorerLedger(resumed.state)).toEqual(scorerLedger(alternate.state));
    expect(scorerLedger(resumed.state)?.nights).toBe(10);
    expectReconciled(resumed.state, 160, 424);
    expect(goalsFor(resumed.state, 'Real Madrid', 'Rodrygo')).toBe(goalsFor(before, 'Real Madrid', 'Rodrygo') + 2);
    expect(goalsFor(resumed.state, 'Aston Villa', 'Tammy Abraham')).toBe(goalsFor(before, 'Aston Villa', 'Tammy Abraham') + 1);
    expect(scorerLedger(scoreOnlyResumed.state)).toBeUndefined();
    expect(championsLeagueScorerRace(scoreOnlyResumed.state)).toMatchObject({ status: 'unavailable', leaders: [] });
  });

  it('reopens a legacy staged first leg and credits its goals once the return leg settles', () => {
    const madrid = legacyStart('Real Madrid', MADRID);
    const before = playTo(madrid, MADRID, 32).state;
    const first = next(before, MADRID).value;
    expect(first.report).toMatchObject({
      competition: 'uclKo', home: 'Real Madrid', away: 'PSG', homeGoals: 2, awayGoals: 1, tie: { leg: 1 },
    });
    expect(first.state.uclScorers).toMatchObject({
      nights: 6, players: before.uclScorers?.players,
      firstLeg: { round: 'QF', home: 'Real Madrid', away: 'PSG', homeGoals: 2, awayGoals: 1,
        credits: [expect.objectContaining({ name: 'Yan Diomande' }), expect.objectContaining({ name: 'Jude Bellingham' }),
          expect.objectContaining({ name: 'Ousmane Dembélé' })] },
    });
    expect(saveCareer(first.state)).toBe(true);
    const active = loadCareer()!;
    const parked = loadCareer(serializeParkedCareer(first.state))!;
    expect(active.uclScorers).toEqual(first.state.uclScorers);
    expect(parked.uclScorers).toEqual(first.state.uclScorers);
    const resumed = playTo(active, MADRID, 35);
    const alternate = playTo(parked, MADRID, 35);
    expect(resumed.reports).toEqual(alternate.reports);
    expect(resumed.reports.at(-1)).toMatchObject({
      home: 'PSG', away: 'Real Madrid', homeGoals: 0, awayGoals: 1, tie: { leg: 2, through: true },
    });
    expect(resumed.state.uclScorers).toEqual(alternate.state.uclScorers);
    expect(resumed.state.uclScorers?.nights).toBe(7);
    expect(resumed.state.uclScorers?.firstLeg).toBeUndefined();
    expect(goalsFor(resumed.state, 'Real Madrid', 'Yan Diomande')).toBe(goalsFor(before, 'Real Madrid', 'Yan Diomande') + 2);
    expect(goalsFor(resumed.state, 'PSG', 'Ousmane Dembélé')).toBe(goalsFor(before, 'PSG', 'Ousmane Dembélé') + 1);
  });

  it('credits the natural Madrid final without giving Bayern a player goal for the own goal', () => {
    const before = madridBeforeFinal();
    const final = next(before, 116306).value;
    expect(final.report).toMatchObject({
      home: 'Real Madrid', away: 'Bayern Munich', homeGoals: 2, awayGoals: 1, detail: { venue: 'neutral' },
      myScorers: [
        expect.objectContaining({ name: 'Federico Valverde', minute: 26 }),
        expect.objectContaining({ name: 'Yan Diomande', minute: 37 }),
      ],
      oppScorers: [
        { name: 'Denzel Dumfries', minute: 79, drawn: 'Aleksandar Pavlovic', og: true },
      ],
    });
    expect(uclHolderOf(final.state)).toBe('Real Madrid');
    expect(scorerLedger(final.state)?.nights).toBe(17);
    expect(scorerLedger(final.state)?.ownGoals).toBe(scorerLedger(before)!.ownGoals + 1);
    for (const goal of final.report!.myScorers) {
      expect(goalsFor(final.state, 'Real Madrid', goal.name)).toBe(goalsFor(before, 'Real Madrid', goal.name) + 1);
    }
    expect(goalsFor(final.state, 'Real Madrid', 'Denzel Dumfries')).toBe(goalsFor(before, 'Real Madrid', 'Denzel Dumfries'));
    expect(scorerLedger(final.state)?.players.filter(([, , club]) => club === 'Bayern Munich'))
      .toEqual(scorerLedger(before)?.players.filter(([, , club]) => club === 'Bayern Munich'));
    expectReconciled(final.state, 189, 493);
    // The six unresolved goals exceed the leading player's margin, so this replay cannot confirm a winner.
    expect(championsLeagueScorerRace(final.state)).toMatchObject({
      status: 'undecided', leaders: [], unresolved: 6,
    });
    expect(championsLeagueScorerRace(final.state).rows[0]).toMatchObject({ name: 'Harry Kane', club: 'Bayern Munich', goals: 13 });
    expect(tape(MADRID + 0xa01, () => finishSeason(final.state)).value.summary.uclScorerAward)
      .toBeUndefined();

    const old = loadCareer(JSON.stringify(scoreOnly(final.state)));
    expect(uclHolderOf(old!)).toBe('Real Madrid');
    expect(championsLeagueScorerRace(old!)).toMatchObject({ status: 'unavailable', leaders: [] });
    expect(tape(MADRID + 0xa01, () => finishSeason(old!)).value.summary.uclScorerAward).toBeUndefined();
  });

  it.each([
    ['Espanyol', 'Dani García'],
    ['Blackburn Rovers', 'Barry Ferguson'],
    ['Málaga', 'Ivan Leko'],
    ['Liverpool', 'Igor Biscan'],
  ])('opens 2005-06 without %s retaining %s', async (club, name) => {
    await ensureEraRosters('era2005');
    const fresh = tape(MADRID, () => startCareer(club, 'era2005')).value;
    const madrid = tape(MADRID, () => startCareer('Real Madrid', 'era2005')).value;
    expect(fresh.squad.some(player => player.name === name)).toBe(false);
    expect(worldRosterFor(madrid, club).some(player => player.n === name)).toBe(false);
  });

  it('keeps the 2005 scorer pools free of duplicate opening player identities', () => {
    const identity = (name: string) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const leagueNames = new Set(Object.values(ERA2005_ROSTERS).flatMap(roster => roster.map(player => identity(player.n))));
    const cupNames = [...HISTORIC_2005_CUP_ROSTERS.values()].flatMap(roster => roster.map(player => identity(player.name)));
    expect(new Set(cupNames).size).toBe(cupNames.length);
    expect(cupNames.filter(name => leagueNames.has(name))).toEqual([]);
  });

  it('reconciles every goal in the seeded 2005 opening campaign', async () => {
    await ensureEraRosters('era2005');
    const madrid = tape(MADRID, () => startCareer('Real Madrid', 'era2005')).value;
    const throughGroup = playTo(madrid, MADRID, 16);
    const managedScorers = [
      { home: 'Real Madrid', away: 'Benfica', club: 'Benfica', goals: [{ name: 'Simão Sabrosa', minute: 75 }] },
      { home: 'PSV', away: 'Real Madrid', club: 'PSV', goals: [{ name: 'Jefferson Farfán', minute: 40 }, { name: 'Alex', minute: 85 }] },
    ];
    for (const { home, away, club, goals } of managedScorers) {
      const report = throughGroup.reports.find(match => match.home === home && match.away === away);
      expect(report?.oppScorers).toEqual(goals);
      const goalShots = report?.detail?.play.filter(event => event.side === 'opp' && event.goal)
        .map(event => ({ name: event.who, minute: event.minute }));
      expect(goalShots).toEqual(goals);
      for (const { name } of goals) expect(goalsFor(throughGroup.state, club, name)).toBeGreaterThan(0);
    }
    const knockoutSeed = 116138;
    const before = playTo(throughGroup.state, knockoutSeed, 55).state;
    expect(before.uclExit).toBe('R16');
    const reopened = loadCareer(serializeParkedCareer(before));
    expect(reopened?.uclScorers).toEqual(before.uclScorers);
    const snapshot = JSON.stringify(reopened!.uclScorers);
    const { value: final } = next(reopened!, knockoutSeed);
    expect(final.report).toBeUndefined();
    expect(final.state.uclBracket?.find(tie => tie.round === 'F')).toMatchObject({
      home: 'Barcelona', away: 'Manchester United', homeGoals: 1, awayGoals: 2, winner: 'Manchester United', mine: false,
    });
    expectReconciled(final.state, 125, 330);
    const goalsForClub = (state: CareerState, club: string) => state.uclScorers!.players
      .filter(row => row[2] === club).reduce((sum, row) => sum + row[3], 0);
    expect(goalsForClub(final.state, 'Barcelona') - goalsForClub(before, 'Barcelona')).toBe(1);
    expect(goalsForClub(final.state, 'Manchester United') - goalsForClub(before, 'Manchester United')).toBe(2);
    for (const [club, count, laterArrival] of [
      ['Ajax', 9, 'Klaas-Jan Huntelaar'],
      ['Rosenborg', 9, 'Steffen Iversen'],
      ['Olympiacos', 18, 'Michał Żewłakow'],
      ['Fenerbahçe', 9, 'Zafer Biryol'],
      ['Benfica', 9, 'Fabrizio Miccoli'],
      ['Rangers', 10, 'Kris Boyd'],
      ['Rapid Vienna', 11, 'Mario Bazina'],
      ['Club Brugge', 12, 'Javier Portillo'],
      ['Sparta Prague', 12, 'Tomáš Poláček'],
      ['Anderlecht', 7, 'Roland Juhász'],
      ['Porto', 6, 'Marek Čech'],
      ['Panathinaikos', 4, 'Sándor Torghelle'],
      ['PSV', 7, 'Arouna Koné'],
      ['Artmedia Bratislava', 16, 'Peter Petráš'],
      ['Thun', 10, 'Grégory Duruz'],
    ] as const) {
      expect(goalsForClub(final.state, club), club).toBe(count);
      const roster = HISTORIC_2005_CUP_ROSTERS.get(club)!;
      expect(roster.some(player => player.name === laterArrival)).toBe(false);
      const eligible = new Set(roster.filter(player => player.line !== 'GK').map(player => player.name));
      for (const [, name, recordedClub, , generated] of final.state.uclScorers!.players) {
        if (recordedClub !== club) continue;
        expect(eligible.has(name)).toBe(true);
        expect(generated).toBeUndefined();
      }
    }
    const olympiacos = final.state.uclScorers!.players.filter(row => row[2] === 'Olympiacos');
    const scorerNames = olympiacos.map(row => row[1]);
    expect(scorerNames).toEqual(expect.arrayContaining(['Dani García', 'Haruna Babangida']));
    expect(final.state.uclScorers?.players.some(row => row[1] === 'Barry Ferguson' && row[2] === 'Rangers')).toBe(true);
    expect(final.state.uclScorers?.unresolved).toBe(0);
    expect(final.state.uclScorers?.ownGoals).toBe(11);
    expect(championsLeagueScorerRace(final.state)).toMatchObject({
      status: 'winner', leaders: [{ name: 'Ruud van Nistelrooy', club: 'Manchester United', goals: 9 }],
    });
    expect(JSON.stringify(reopened!.uclScorers)).toBe(snapshot);
  });

  it.each([
    { name: 'Dani García', id: 'p-dani-garcia', from: 'Espanyol', cupClub: 'Olympiacos', position: 'ST', age: 30, rating: 68, value: 1.5, seed: 116151, week: 3 },
    { name: 'Barry Ferguson', id: 'p-barry-ferguson', from: 'Blackburn Rovers', cupClub: 'Rangers', position: 'CDM', age: 26, rating: 76, value: 6.8, seed: MADRID, week: 3 },
    { name: 'Ivan Leko', id: 'p-ivan-leko', from: 'Málaga', cupClub: 'Club Brugge', position: 'CAM', age: 26, rating: 70, value: 2.3, seed: 116148, week: 7 },
    { name: 'Igor Biscan', scorerName: 'Igor Bišćan', id: 'p-igor-biscan', from: 'Liverpool', cupClub: 'Panathinaikos', position: 'CDM', age: 26, rating: 73, value: 3.8, seed: 116151, week: 3 },
  ] as const)('respects a 2005 save that already moved $name to another club', async (fixture) => {
    const { name, id, from, cupClub, position, age, rating, value, seed, week } = fixture;
    const scorerName = 'scorerName' in fixture ? fixture.scorerName : name;
    await ensureEraRosters('era2005');
    const madrid = tape(seed, () => startCareer('Real Madrid', 'era2005')).value;
    const samePosition = madrid.squad.find(player => player.position === position)!;
    const player = { ...samePosition, id, name, position, age, rating, value };
    const pending = playTo(madrid, seed, week).state;
    const hasCredit = (state: CareerState) => state.uclScorers?.players
      .some(row => row[1] === scorerName && row[2] === cupClub) ?? false;
    const available = next(pending, seed).value.state;
    expect(hasCredit(pending)).toBe(false);
    expect(hasCredit(available)).toBe(true);

    const legacy = recordWorldRosterTransfer(pending, {
      player, from, to: 'Sevilla', kind: 'permanent', since: 0,
    });
    const key = JSON.stringify(['era2005', from, name, position, 2005 - age, 0]);
    const reopened = loadCareer(serializeParkedCareer(legacy))!;
    expect(worldRosterOwner(reopened, key)).toBe('Sevilla');

    const replayed = next(reopened, seed).value.state;
    expect(replayed.pairResults?.[UCL_GROUP_LEDGER]).toEqual(available.pairResults?.[UCL_GROUP_LEDGER]);
    expect(hasCredit(replayed)).toBe(false);
    expect(replayed.uclScorers?.players.some(row => row[1] === name && row[2] === cupClub)).toBe(false);
    const scores = Object.values(available.pairResults?.[UCL_GROUP_LEDGER] ?? {});
    const total = scores.reduce((sum, [home, away]) => sum + home + away, 0);
    expect(scores.length).toBeGreaterThan(0);
    expectReconciled(available, scores.length, total);
    expectReconciled(replayed, scores.length, total);
    const restored = loadCareer(serializeParkedCareer(replayed))!;
    expect(restored.uclScorers).toEqual(replayed.uclScorers);
    expect(worldRosterOwner(restored, key)).toBe('Sevilla');
  });

  it('keeps a decisive award in the review and past season after normal rollover', () => {
    const { final, award } = decisiveMadridFinal();
    const finished = tape(MADRID + 0xa01, () => finishSeason(final)).value;
    expect(finished.summary.uclScorerAward).toEqual(award);
    expect(saveCareer(finished.state)).toBe(true);
    const active = loadCareer();
    const parked = loadCareer(serializeParkedCareer(finished.state));
    expect(active?.pendingSummary?.uclScorerAward).toEqual(award);
    expect(parked?.history.at(-1)?.uclScorerAward).toEqual(award);
    const nextSeason = tape(MADRID + 0xa02, () => startNextSeason(active!)).value;
    expect(nextSeason.season).toBe(2);
    expect(scorerLedger(nextSeason)?.nights ?? 0).toBe(0);
    expect(nextSeason.history.find(row => row.season === 1)?.uclScorerAward).toEqual(award);
  });

  it('keeps a confirmed award when a new season starts before the review', () => {
    const { final, award } = decisiveMadridFinal();
    expect(final.pendingSummary).toBeNull();
    expect(final.history.some(row => row.season === final.season)).toBe(false);
    const nextSeason = tape(MADRID + 0xa03, () => startNextSeason(final, 'Bayern Munich')).value;
    expect(nextSeason).toMatchObject({ season: 2, clubName: 'Bayern Munich' });
    expect(nextSeason.history.some(row => row.season === final.season)).toBe(false);
    expect(nextSeason.unreviewedUclScorerAwards).toEqual([{ season: 1, club: 'Real Madrid', winners: award }]);
    expect(scorerLedger(nextSeason)?.nights ?? 0).toBe(0);
    expect(saveCareer(nextSeason)).toBe(true);
    expect(loadCareer()?.unreviewedUclScorerAwards).toEqual(nextSeason.unreviewedUclScorerAwards);
  });

  it('keeps the finished modern tournament and its old club award after an accepted appointment', () => {
    const { final, award } = decisiveMadridFinal();
    const club = 'Bayern Munich';
    const league = REAL_LEAGUES.find(item => item.clubs.includes(club));
    if (!league) throw new Error('The fixture needs a Champions League club in a different league');
    // Place the accepted offer at the final so the ordinary handover consumes it.
    const offered: CareerState = { ...final, jobHunt: {
      open: { club, league: league.id, tier: 1, season: final.season, week: final.week,
        matchesLeft: 0, roll: 0, status: 'accepted' },
      cooldowns: [], sentSeason: final.season, sent: 1, summerMove: null,
    } };
    const joined = tape(MADRID + 0xa04, () => joinClubNow(offered)).value;
    expect(joined?.clubName).toBe(club);
    expect(joined?.worldComps?.ucl).toMatchObject({ f: 'l36', me: 'Real Madrid' });
    expect(evalWorldUcl(joined!)).toEqual(evalWorldUcl(final));
    expect(scorerLedger(joined!)).toEqual(scorerLedger(final));
    expect(championsLeagueScorerRace(joined!)).toMatchObject({ status: 'winner', leaders: award });
    expect(joined?.pendingUclScorerAward).toEqual({ club: 'Real Madrid', winners: award });

    expect(saveCareer(joined!)).toBe(true);
    const stored = loadCareer();
    expect(stored?.pendingUclScorerAward).toEqual(joined?.pendingUclScorerAward);
    const end = playTo(stored!, MADRID + 0xa05, stored!.calendar.length).state;
    expect(evalWorldUcl(end)).toEqual(evalWorldUcl(final));
    expect(scorerLedger(end)).toEqual(scorerLedger(final));
    expect(championsLeagueScorerRace(end)).toMatchObject({ status: 'winner', leaders: award });
    const review = tape(MADRID + 0xa06, () => finishSeason(end)).value;
    expect(review.summary.uclScorerAward).toEqual(award);
    expect(review.state.history.find(row => row.season === final.season)?.uclScorerAward).toEqual(award);
  });
});
