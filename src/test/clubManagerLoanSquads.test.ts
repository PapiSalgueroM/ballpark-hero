// @vitest-environment node
import { afterEach, beforeAll, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  buildMarket, engineRegistrations, matchFacts, nextFixture, playNextEntry, resumeMatch, loadCareer, loanOutPlayer, loanOutRefusal, marketForScreen,
  oppRosterFor, recallLoanedPlayer, restoreEngineRegistrations, startCareer, worldRosterFor,
  type CareerState,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { agreeLoanPlan, loanPlanPreview } from '@/lib/clubManagerLoanPlan';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
const before = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  Math.random = random;
  restoreEngineRegistrations(before);
});

function open(era: string, club = 'Everton') {
  Math.random = keyedRng('registration|' + era);
  return startCareer(club, era, undefined, undefined, undefined, undefined, { ...CAREER_RULES, openingEnglishSeed: 143 });
}
const reload = (s: CareerState) => loadCareer(JSON.stringify(s))!;
function deal(s: CareerState, kind: 'straight' | 'option') {
  const player = s.squad.find(p => p.position !== 'GK' && !p.openingReserve && !p.onLoan && !loanOutRefusal(s, p.id))!;
  const host = s.leagueClubs.find(club => club !== s.clubName && worldRosterFor(s, club).length < 30
    && !oppRosterFor(s, club).some(p => p.n === player.name))!;
  expect(host).toBeTruthy();
  const state = loanOutPlayer(s, player.id, host, undefined, kind)!;
  expect(state).toBeTruthy();
  return { player, host, state };
}

it.each(['era2005', 'era2010', 'era2015', 'era2020', 'now'])('moves playing rights to the borrower exactly once in %s', era => {
  const start = open(era);
  expect(start.managerLoanSquads).toBe(1);
  const { player, host, state } = deal(start, era === 'era2015' ? 'option' : 'straight');
  const beforeHost = worldRosterFor(start, host);
  for (const current of [state, reload(state)]) {
    const prior = JSON.stringify(current);
    expect(worldRosterFor(current, current.clubName).some(row => row.n === player.name)).toBe(false);
    const rows = worldRosterFor(current, host);
    expect(rows).toHaveLength(beforeHost.length + 1);
    expect(rows.filter(row => row.n === player.name)).toMatchObject([
      { p: player.position, a: player.age, r: player.rating, worldRosterKey: expect.any(String) },
    ]);
    expect(oppRosterFor(current, host).filter(row => row.n === player.name)).toHaveLength(1);
    expect(buildMarket(current).some(row => row.name === player.name)).toBe(false);
    expect(marketForScreen(current).some(row => row.name === player.name)).toBe(false);
    expect(JSON.stringify(current)).toBe(prior);
  }
  const recalled = reload(recallLoanedPlayer(reload(state), player.id)!);
  expect(recalled.squad.filter(p => p.name === player.name)).toHaveLength(1);
  expect(worldRosterFor(recalled, host)).toEqual(beforeHost);
  expect(loanOutPlayer(recalled, player.id, host)).toBeNull();
});

it('keeps existing loan rules on old saves and rejects an unknown rule', () => {
  const legacy = open('era2010');
  delete legacy.managerLoanSquads;
  const { state, host, player } = deal(reload(legacy), 'option');
  expect(reload(state).managerLoanSquads).toBeUndefined();
  expect(oppRosterFor(reload(state), host).some(row => row.n === player.name)).toBe(false);
  expect(loadCareer(JSON.stringify({ ...state, managerLoanSquads: 2 }))).toBeNull();
});

it('respects the opening schedule and ignores an expired registration', () => {
  const start = open('era2020', 'Chelsea');
  const opening = start.loanedOut!.find(l => l.player.name === 'Ethan Ampadu')!;
  expect(opening.player.openingLoan?.endDate).toBe('2021-05-31');
  const { state, host, player } = deal(start, 'option');
  const changed = reload(state);
  expect(oppRosterFor(changed, opening.club).filter(p => p.n === opening.player.name)).toHaveLength(1);
  const old = { ...changed, loanedOut: changed.loanedOut!.map(l => l.player.id === player.id ? { ...l, season: 0 } : l) };
  expect(worldRosterFor(old, host).some(row => row.n === player.name)).toBe(false);
  expect(worldRosterFor(changed, host, 1).some(row => row.n === player.name)).toBe(false);
});

// A player can be on the host's books but ineligible for one specific match.
// Use the normal host quote and completion paths, including the 2026 team sheet.
it.each([
  ['era2005', 'Everton', 'Andy van der Meyde', 'Chelsea'],
  ['era2010', 'Udinese', 'Antonio Di Natale', 'Napoli'],
  ['era2015', 'Everton', 'Romelu Lukaku', 'Tottenham'],
  ['era2020', 'Everton', 'James Rodríguez', 'Liverpool'],
  ['now', 'Everton', 'Brennan Johnson', 'Bournemouth'],
])('checks both lineups against the parent after reload in %s', (era, team, name, host) => {
  Math.random = keyedRng('loan sheet|' + era);
  const start = turnOnNoSack(startCareer(team, era, undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 }));
  const player = start.squad.find(p => p.name === name)!;
  const quote = loanPlanPreview(start, player.id, host, 'straight')!;
  expect(quote).toBeTruthy();
  let state = reload(agreeLoanPlan(start, quote)!);
  // Udinese host Napoli on matchday 14 in the archived 2010/11 draw.
  // The summer window also takes a turn. Check the old stopping point
  // and the exact matchday before checking both teams.
  const archived = era === 'era2010' && state.historicalItalianCalendar === 1;
  for (let i = 0; i < (archived ? 14 : 10); i++) {
    const fixture = nextFixture(state);
    if (archived && i === 10) expect(fixture).toMatchObject({ competition: 'league', opponent: 'Cagliari' });
    if (fixture.kind === 'match' && fixture.opponent === host) break;
    state = playNextEntry(state, { skipHalftime: true }).state;
  }
  if (era === 'era2010') {
    expect(archived).toBe(true);
    expect(state.resultLog!.filter(row => row.competition === 'league')).toHaveLength(13);
    expect(nextFixture(state)).toMatchObject({ home: true });
  }
  expect(nextFixture(state)).toMatchObject({ competition: 'league', opponent: host });
  const eligible = team === 'Udinese';
  if (!eligible) expect(matchFacts(state)!.oppDanger).not.toContain(name);
  expect(oppRosterFor(state, host).filter(row => row.n === name)).toHaveLength(1);
  const interval = reload(playNextEntry(state).state);
  expect(interval.live!.opponent).toBe(host);
  expect(interval.live!.oppXi).toHaveLength(11);
  expect(interval.live!.oppXi!.some(p => p.n === name)).toBe(eligible);
  expect(interval.live!.oppBench!.some(p => p.n === name)).toBe(false);
  const result = resumeMatch(interval, true);
  expect(result.kind).toBe('match');
  expect(result.report!.detail!.oppXi!.some(p => p.n === name)).toBe(eligible);
  if (!eligible) expect(result.report!.oppScorers.some(p => p.name === name)).toBe(false);
  const held = reload(result.state);
  expect(oppRosterFor(held, host).filter(row => row.n === name)).toHaveLength(1);
  expect(held.squad.some(p => p.name === name)).toBe(false);
});
