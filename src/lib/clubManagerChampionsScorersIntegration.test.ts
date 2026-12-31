import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  withLegacyKeeperSelection, championsLeagueScorerRace, completedChampionsLeagueScorerAward, engineRegistrations, evalWorldUcl, finishSeason, loadCareer, playNextEntry, REAL_LEAGUES,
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

// The original group tests predate the move to 36 teams. Start them
// with authentic opening saves and settle every fixture on today's engine.
// scripts/qa/clubManagerScorerSeeds.mjs reproduces the four inputs.
const openings = JSON.parse(readFileSync('src/test/fixtures/clubManagerScorerDraws.json', 'utf8')) as {
  club: string; seed: number; revision: string; value: CareerState;
}[];
function archivedStart(club: string, seed: number) {
  const matches = openings.filter(row => row.club === club && row.seed === seed);
  expect(matches).toHaveLength(1);
  const start = loadCareer(JSON.stringify(matches[0].value));
  expect(start).toMatchObject({ season: 1, week: 0, clubName: club, history: [] });
  if (club !== 'Chelsea') expect(start?.uclGroup?.opponents).toHaveLength(3);
  return start!;
}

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
  const play = (from: CareerState) => {
    const advance = () => playNextEntry(from, { skipHalftime: true, untilWeek: through });
    // Only the archived 2026 groups predate the keeper change. New
    // league-phase starts and historical starts use current selection.
    return from.eraId === 'now' && from.uclGroup ? withLegacyKeeperSelection(advance) : advance();
  };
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
  const group = Object.values(state.pairResults?.[UCL_GROUP_LEDGER] ?? {});
  const knockouts = (state.uclBracket ?? []).flatMap(tie => tie.leg1 || tie.leg2
    ? [tie.leg1, tie.leg2].flatMap(leg => leg ? [[leg.homeGoals, leg.awayGoals]] : [])
    : tie.homeGoals !== null && tie.awayGoals !== null ? [[tie.homeGoals, tie.awayGoals]] : []);
  const scores = [...group, ...knockouts];
  expect(scores).toHaveLength(count);
  expect(scores.reduce((total, [home, away]) => total + home + away, 0)).toBe(goals);
  const ledger = state.uclScorers;
  expect(ledger).toBeDefined();
  expect(ledger!.players.reduce((total, row) => total + row[3],
    ledger!.ownGoals + ledger!.unresolved + (ledger!.firstLeg?.credits.length ?? 0))).toBe(goals);
}

let originalFinal: CareerState | undefined;
function madridBeforeFinal() {
  if (originalFinal) return structuredClone(originalFinal);
  const madrid = archivedStart('Real Madrid', MADRID);
  // Seed the first two group nights and the knockout rounds through normal calendar play.
  const beforeOpener = playTo(madrid, MADRID, 3).state;
  const opener = next(beforeOpener, 116141).value.state;
  const beforeSecond = playTo(opener, MADRID, 7).state;
  const second = next(beforeSecond, 116217).value.state;
  const quarterFinals = playTo(second, MADRID, 32).state;
  const semiReturn = playTo(quarterFinals, 116138, 44).state;
  const finalists = next(semiReturn, 116170).value.state;
  originalFinal = playTo(finalists, MADRID, 53).state;
  return structuredClone(originalFinal);
}

function goalsFor(state: CareerState, club: string, name: string) {
  return state.uclScorers?.players.filter(([, player, team]) => player === name && team === club)
    .reduce((goals, row) => goals + row[3], 0) ?? 0;
}

function scoreOnly(state: CareerState): CareerState {
  const older = JSON.parse(JSON.stringify(state)) as CareerState;
  delete older.uclScorers;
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
  const kickoff = tape(MADRID + before.week + 1, () => withLegacyKeeperSelection(() => playNextEntry(before))).value;
  const paused = kickoff.state;
  const live = paused.live;
  expect(kickoff.kind).toBe('halftime');
  if (!live || !before.uclScorers) throw new Error('The final must have a settled tournament prefix and a live first half');
  const scorer = paused.squad.find(player => player.name === 'Jude Bellingham' && live.startXi.includes(player.id));
  if (!scorer) throw new Error('Jude Bellingham must start the final');
  // Hold the result decisive even when earlier AI goals lacked named scorers.
  const goals = 1 + before.uclScorers.players.reduce((highest, player) => Math.max(highest, player[3]), 0)
    + before.uclScorers.unresolved;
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

  it.each([['Club Brugge', BRUGGE], ['Real Madrid', MADRID]] as const)(
    'opens the current 36-team draw for %s and keeps all first-night credits on reload', (club, seed) => {
      const fresh = tape(seed, () => startCareer(club)).value;
      expect(fresh.uclGroup).toBeNull();
      expect(fresh.worldComps?.ucl?.clubs).toHaveLength(36);
      const first = fresh.calendar.findIndex(entry => entry.type === 'uclNight' && entry.night?.n === 0);
      expect(first).toBeGreaterThanOrEqual(0);
      const settled = playTo(fresh, seed, first + 1).state;
      const fixtures = evalWorldUcl(settled)!.nights[0].fixtures;
      expect(fixtures).toHaveLength(18);
      const race = championsLeagueScorerRace(settled);
      expect(race.rows.reduce((n, row) => n + row.goals, race.unresolved + race.ownGoals))
        .toBe(fixtures.reduce((n, game) => n + game.hg! + game.ag!, 0));
      const reopened = loadCareer(serializeParkedCareer(settled))!;
      expect(championsLeagueScorerRace(reopened)).toEqual(race);
      expect(evalWorldUcl(reopened)).toEqual(evalWorldUcl(settled));
    });

  it('reconciles the same 2005 PSV fixture with current keeper and defensive cover selection', async () => {
    await ensureEraRosters('era2005');
    const madrid = tape(MADRID, () => startCareer('Real Madrid', 'era2005')).value;
    const { reports, state } = playTo(madrid, MADRID, 16);
    const psv = reports.find(match => match.home === 'PSV' && match.away === 'Real Madrid')!;
    expect(psv).toMatchObject({ homeGoals: 2, awayGoals: 2, oppScorers: [
      { name: 'Jefferson Farfán', minute: 40 }, { name: 'Jefferson Farfán', minute: 59 },
    ] });
    expect(psv.detail?.play.filter(event => event.side === 'opp' && event.goal)
      .map(event => ({ name: event.who, minute: event.minute }))).toEqual(psv.oppScorers);
    expect(goalsFor(state, 'PSV', 'Jefferson Farfán')).toBeGreaterThanOrEqual(2);
    expect(loadCareer(serializeParkedCareer(state))?.uclScorers).toEqual(state.uclScorers);
  });

  it('records the managed opener and other groups on the same Champions League matchday', () => {
    const fresh = archivedStart('Club Brugge', BRUGGE);
    const before = playTo(fresh, BRUGGE, 3).state;
    const opener = next(before, 115454).value;
    expect(opener.report).toMatchObject({
      competition: 'uclGroup', home: 'Club Brugge', away: 'Real Madrid', homeGoals: 1, awayGoals: 3,
      myScorers: [expect.objectContaining({ name: 'Hans Vanaken', minute: 9 })],
    });
    expect(opener.state.uclScorers?.nights).toBe(1);
    expect(goalsFor(opener.state, 'Club Brugge', 'Hans Vanaken')).toBe(1);
    expect(opener.state.uclScorers?.players.some(([, , club]) => !['Club Brugge', 'Real Madrid'].includes(club))).toBe(true);
    expectReconciled(opener.state, 16, 40);
  });

  it('starts a pristine older draw whose other groups are created at the opening whistle', () => {
    const fresh = archivedStart('Club Brugge', BRUGGE);
    const legacy = playTo(fresh, BRUGGE, 3).state;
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
    const brugge = archivedStart('Club Brugge', BRUGGE);
    const legacy = scoreOnly(playTo(brugge, BRUGGE, 6).state);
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

  it.each(['original', 'current'])('records a new Chelsea spectator edition from its first night without changing the football (%s)', edition => {
    // Adjacent to the existing 0x1503a spectator replay, with a settled winner despite two unresolved goals.
    const seed = 0x1503b;
    const quick = { skipHalftime: true, noCoach: true };
    const start = edition === 'original' ? archivedStart('Chelsea', seed) : tape(seed, () => startCareer('Chelsea')).value;
    let tracked = turnOnNoSack(start)!;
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
    if (edition === 'original') {
      expect(evalWorldUcl(tracked)).toMatchObject({ done: true, winner: 'Real Madrid', runnerUp: 'Manchester City' });
    } else {
      expect(evalWorldUcl(tracked)).toMatchObject({ done: true, winner: 'Real Madrid', runnerUp: 'Manchester United' });
    }
    expect(watchedComparisonState(tracked)).toEqual(watchedComparisonState(scoreOnlySave));
    expect(scoreOnlySave.worldComps?.ucl?.scorers).toBeUndefined();
    expect(championsLeagueScorerRace(scoreOnlySave)).toMatchObject({ status: 'unavailable', leaders: [] });
    expect(completedChampionsLeagueScorerAward(scoreOnlySave)).toBeUndefined();
    expect(tape(seed + 100, () => finishSeason(scoreOnlySave)).value.summary.uclScorerAward).toBeUndefined();

    const award = edition === 'original' ? [{ name: 'Lautaro Martínez', club: 'Inter Milan', goals: 16 }]
      : [{ name: 'Kylian Mbappé', club: 'Real Madrid', goals: 14 }];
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

  it('settles all 109 matches after Club Brugge leaves at the group stage', () => {
    const brugge = archivedStart('Club Brugge', BRUGGE);
    const exit = playTo(brugge, BRUGGE, 21).state;
    expect(exit).toMatchObject({ uclKoRound: 'out', uclExit: 'group' });
    expect(exit.uclScorers?.nights).toBe(6);
    expectReconciled(exit, 96, 279);
    const own = exit.uclScorers?.players.filter(([, , club]) => club === 'Club Brugge');

    const beforeAI = playTo(exit, BRUGGE, 32).state;
    expect(beforeAI.uclScorers).toEqual(exit.uclScorers);
    const quarterFinals = next(beforeAI, BRUGGE).value;
    expect(quarterFinals.report).toBeUndefined();
    expect(quarterFinals.state.uclScorers?.nights).toBe(7);
    expectReconciled(quarterFinals.state, 104, 293);

    const finished = playTo(quarterFinals.state, BRUGGE, 50).state;
    expect(finished.uclBracket?.find(tie => tie.round === 'F')).toMatchObject({
      home: 'PSG', away: 'Roma', homeGoals: 1, awayGoals: 1, winner: 'Roma', aet: true, pens: true, mine: false,
    });
    expect(finished.uclScorers?.nights).toBe(9);
    expect(finished.uclScorers?.players.filter(([, , club]) => club === 'Club Brugge')).toEqual(own);
    expectReconciled(finished, 109, 303);
  });

  it('fills only anonymous LASK goals from verified players available in the opening season', () => {
    const madrid = archivedStart('Real Madrid', MADRID);
    const pending = playTo(madrid, MADRID, 3).state;
    const verified = ['Samuel Adeniran', 'Moses Usor', 'Sascha Horvath', 'Alessandro Schöpf'];
    const goneNames = [...(pending.goneNames ?? []), ...verified.map(name => name.replace('ö', 'o'))];
    const matchSeed = 116483;
    const control = next({ ...pending, goneNames }, matchSeed);
    const tracked = next(pending, matchSeed);
    const results = tracked.value.state.pairResults?.[UCL_GROUP_LEDGER];
    expect(results?.['Galatasaray|LASK']).toEqual([0, 2]);
    expect(results).toEqual(control.value.state.pairResults?.[UCL_GROUP_LEDGER]);
    expect(tracked.draws).toEqual(control.draws);
    expect(tracked.value.report).toEqual(control.value.report);
    const ledger = tracked.value.state.uclScorers!;
    const controlLedger = control.value.state.uclScorers!;
    const lask = ledger.players.filter(([, , club]) => club === 'LASK');
    expect(lask.reduce((goals, row) => goals + row[3], 0)).toBe(2);
    expect(lask.map(([, name]) => name).sort()).toEqual(['Samuel Adeniran', 'Sascha Horvath']);
    expect(lask.every(([id, name, club, , generated]) => verified.includes(name)
      && id === JSON.stringify(['now', club, name]) && generated === undefined)).toBe(true);
    expect(ledger.players.filter(([, , club]) => club !== 'LASK')).toEqual(controlLedger.players);
    expect(ledger).toMatchObject({ unresolved: 0, ownGoals: 0 });
    expect(controlLedger).toMatchObject({ unresolved: 2, ownGoals: 0 });
    expect(loadCareer(serializeParkedCareer(tracked.value.state))?.uclScorers).toEqual(ledger);
    expect(loadCareer(serializeParkedCareer(control.value.state))?.uclScorers).toEqual(controlLedger);
  });

  it('credits a verified LASK defender when an anonymous centre-back scores', () => {
    const seed = 119735;
    const madrid = archivedStart('Real Madrid', seed);
    const pending = playTo(madrid, seed, 3).state;
    const settled = next(pending, 119781).value.state;
    expect(settled.pairResults?.[UCL_GROUP_LEDGER]?.['LASK|Sporting CP']).toEqual([1, 1]);
    const lask = settled.uclScorers?.players.filter(([, , club]) => club === 'LASK');
    expect(lask).toHaveLength(1);
    const [id, name, club, goals] = lask![0];
    expect(name).toBe('Andrés Andrade');
    expect(id).toBe(JSON.stringify(['now', club, name]));
    expect(goals).toBe(1);
  });

  it('keeps the opening cup additions separate from playable modern roster names', () => {
    const identity = (name: string) => name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    const playable = new Set(Object.values(CM_ROSTERS).flatMap(roster => roster.map(player => identity(player.n))));
    const additions = [...OPENING_2026_CUP_SCORERS.values()].flatMap(pool => pool.map(player => identity(player.name)));
    expect(OPENING_2026_CUP_SCORERS.get('LASK')).toHaveLength(6);
    expect(new Set(additions).size).toBe(additions.length);
    expect(additions.filter(name => playable.has(name))).toEqual([]);
  });

  it('keeps the Roma first-leg credits through active and parked reloads without changing either leg', () => {
    const madrid = archivedStart('Real Madrid', MADRID);
    const before = playTo(madrid, 116144, 32).state;
    const firstLegSeed = 116241;
    const tracked = next(before, firstLegSeed);
    const control = next(scoreOnly(before), firstLegSeed);
    expect(tracked.draws).toEqual(control.draws);
    expect(tracked.value.report).toEqual(control.value.report);
    expect(tracked.value.report).toMatchObject({
      home: 'Real Madrid', away: 'Roma', homeGoals: 1, awayGoals: 1, tie: { leg: 1 },
      myScorers: [expect.objectContaining({ name: 'Vinicius Junior', minute: 60 })],
      oppScorers: [expect.objectContaining({ name: 'Donyell Malen', minute: 46 })],
    });
    const first = tracked.value.state;
    expect(first.uclScorers?.nights).toBe(6);
    expect(first.uclScorers?.players).toEqual(before.uclScorers?.players);
    expect(first.uclScorers?.firstLeg).toMatchObject({
      round: 'QF', home: 'Real Madrid', away: 'Roma', homeGoals: 1, awayGoals: 1,
      credits: [
        expect.objectContaining({ name: 'Vinicius Junior', club: 'Real Madrid' }),
        expect.objectContaining({ name: 'Donyell Malen', club: 'Roma' }),
      ],
    });
    expect(first.uclBracket?.find(tie => tie.mine)).toMatchObject({
      leg1: { homeGoals: 1, awayGoals: 1 }, winner: null, homeGoals: null, awayGoals: null,
    });
    expectReconciled(first, 97, 248);
    expect(saveCareer(first)).toBe(true);
    const active = loadCareer();
    const parkedRaw = serializeParkedCareer(first);
    expect(JSON.parse(parkedRaw).saveVersion).toBe('parked-pairs-1');
    const parked = loadCareer(parkedRaw);
    expect(active?.uclScorers).toEqual(first.uclScorers);
    expect(parked?.uclScorers).toEqual(first.uclScorers);
    const snapshot = JSON.stringify(first.uclScorers);
    const preview = championsLeagueScorerRace(first);
    expect(preview.status).toBe('racing');
    for (const [club, name] of [['Real Madrid', 'Vinicius Junior'], ['Roma', 'Donyell Malen']]) {
      expect(preview.rows.find(row => row.club === club && row.name === name)?.goals).toBe(goalsFor(before, club, name) + 1);
    }
    expect(championsLeagueScorerRace(active!)).toEqual(preview);
    expect(championsLeagueScorerRace(parked!)).toEqual(preview);
    expect(JSON.stringify(first.uclScorers)).toBe(snapshot);
    expect(first.uclScorers?.nights).toBe(6);

    const resumed = playTo(active!, MADRID, 35);
    const alternate = playTo(parked!, MADRID, 35);
    const older = loadCareer(JSON.stringify(control.value.state));
    const scoreOnlyResumed = playTo(older!, MADRID, 35);
    expect(resumed.draws).toEqual(alternate.draws);
    expect(resumed.draws).toEqual(scoreOnlyResumed.draws);
    expect(resumed.reports).toEqual(alternate.reports);
    expect(resumed.reports).toEqual(scoreOnlyResumed.reports);
    expect(resumed.reports.at(-1)).toMatchObject({
      home: 'Roma', away: 'Real Madrid', homeGoals: 0, awayGoals: 1,
      tie: { leg: 2, aggMine: 2, aggTheirs: 1, through: true },
    });
    expect(resumed.state.uclBracket).toEqual(scoreOnlyResumed.state.uclBracket);
    expect(resumed.state.uclScorers).toEqual(alternate.state.uclScorers);
    expect(resumed.state.uclScorers?.nights).toBe(7);
    expect(resumed.state.uclScorers?.firstLeg).toBeUndefined();
    expectReconciled(resumed.state, 104, 265);
    expect(goalsFor(resumed.state, 'Real Madrid', 'Vinicius Junior')).toBe(goalsFor(before, 'Real Madrid', 'Vinicius Junior') + 1);
    expect(goalsFor(resumed.state, 'Roma', 'Donyell Malen')).toBe(goalsFor(before, 'Roma', 'Donyell Malen') + 1);
    expect(scoreOnlyResumed.state.uclScorers).toBeUndefined();
    expect(championsLeagueScorerRace(scoreOnlyResumed.state)).toMatchObject({ status: 'unavailable', leaders: [] });
  });

  it('credits the natural Madrid final without giving Porto a player goal for the own goal', () => {
    const before = madridBeforeFinal();
    const kickoff = tape(MADRID + before.week + 1, () => withLegacyKeeperSelection(() => playNextEntry(before))).value;
    expect(kickoff.kind).toBe('halftime');
    const final = tape(116171, () => withLegacyKeeperSelection(() => resumeMatch(kickoff.state))).value;
    expect(final.report).toMatchObject({
      home: 'Real Madrid', away: 'Porto', homeGoals: 2, awayGoals: 1, detail: { venue: 'neutral' },
      myScorers: [
        expect.objectContaining({ name: 'Jude Bellingham', minute: 40 }),
        expect.objectContaining({ name: 'Rodrygo', minute: 87 }),
      ],
      oppScorers: [expect.objectContaining({ name: 'Dean Huijsen', minute: 31, drawn: 'Samu Aghehowa', og: true })],
    });
    expect(uclHolderOf(final.state)).toBe('Real Madrid');
    expect(final.state.uclScorers?.nights).toBe(9);
    expect(final.state.uclScorers?.ownGoals).toBe((before.uclScorers?.ownGoals ?? 0) + 1);
    for (const name of ['Jude Bellingham', 'Rodrygo']) {
      expect(goalsFor(final.state, 'Real Madrid', name)).toBe(goalsFor(before, 'Real Madrid', name) + 1);
    }
    expect(goalsFor(final.state, 'Real Madrid', 'Dean Huijsen')).toBe(goalsFor(before, 'Real Madrid', 'Dean Huijsen'));
    expect(final.state.uclScorers?.players.filter(([, , club]) => club === 'Porto'))
      .toEqual(before.uclScorers?.players.filter(([, , club]) => club === 'Porto'));
    expectReconciled(final.state, 109, 291);
    const winner = { name: 'Samu Aghehowa', club: 'Porto', goals: 13 };
    expect(championsLeagueScorerRace(final.state)).toMatchObject({
      status: 'winner', leaders: [winner], unresolved: 2,
    });
    expect(tape(MADRID + 0xa01, () => finishSeason(final.state)).value.summary.uclScorerAward)
      .toMatchObject([winner]);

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
    const throughGroup = withLegacyKeeperSelection(() => playTo(madrid, MADRID, 16));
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
    const before = withLegacyKeeperSelection(() => playTo(throughGroup.state, knockoutSeed, 55)).state;
    expect(before.uclExit).toBe('R16');
    const reopened = loadCareer(serializeParkedCareer(before));
    expect(reopened?.uclScorers).toEqual(before.uclScorers);
    const snapshot = JSON.stringify(reopened!.uclScorers);
    const { value: final } = withLegacyKeeperSelection(() => next(reopened!, knockoutSeed));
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
    expect(nextSeason.uclScorers?.nights ?? 0).toBe(0);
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
    expect(nextSeason.uclScorers?.nights ?? 0).toBe(0);
    expect(saveCareer(nextSeason)).toBe(true);
    expect(loadCareer()?.unreviewedUclScorerAwards).toEqual(nextSeason.unreviewedUclScorerAwards);
  });

  it('keeps the old award when an accepted appointment replaces the tournament', () => {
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
    expect(joined?.uclGroup).toBeTruthy();
    expect(joined?.uclScorers).toBeUndefined();
    expect(championsLeagueScorerRace(joined!)).toMatchObject({ status: 'unavailable', leaders: [] });
    expect(joined?.pendingUclScorerAward).toEqual({ club: 'Real Madrid', winners: award });

    expect(saveCareer(joined!)).toBe(true);
    const stored = loadCareer();
    expect(stored?.pendingUclScorerAward).toEqual(joined?.pendingUclScorerAward);
    const end = playTo(stored!, MADRID + 0xa05, stored!.calendar.length).state;
    expect(end.uclScorers).toBeUndefined();
    expect(championsLeagueScorerRace(end)).toMatchObject({ status: 'unavailable', leaders: [] });
    const review = tape(MADRID + 0xa06, () => finishSeason(end)).value;
    expect(review.summary.uclScorerAward).toEqual(award);
    expect(review.state.history.find(row => row.season === final.season)?.uclScorerAward).toEqual(award);
  });
});
