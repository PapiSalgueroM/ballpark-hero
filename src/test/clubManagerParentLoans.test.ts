// @vitest-environment node
import { afterEach, beforeAll, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  benchForHalftime, changeLive, dismissalPlanPlayers, effectiveXIWithSlots, engineRegistrations,
  isAvailable, loadCareer, loanIn, makeHalftimeSub, marketForScreen, matchFacts, nextFixture,
  parentLoanAbsences, playNextEntry, resolveXI, restoreEngineRegistrations, resumeMatch, startCareer, type CareerState,
} from '@/lib/clubManager';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
const before = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  Math.random = random;
  restoreEngineRegistrations(before);
});
const reload = (s: CareerState) => loadCareer(JSON.stringify(s))!;

function opening(era: string, club: string, parent: string, name: string) {
  Math.random = keyedRng('incoming loan|' + era + '|0');
  const start = turnOnNoSack(startCareer(club, era, undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 }));
  expect(nextFixture(start)).toMatchObject({ competition: 'league', opponent: parent });
  const listing = marketForScreen(start).find(m => m.name === name && m.club === parent)!;
  const loan = loanIn(start, listing)!;
  const p = loan.squad.find(p => p.name === name)!;
  expect(p).toMatchObject({ onLoan: true, loanFrom: parent });
  const slot = resolveXI(loan).findIndex(x => x?.position === p.position);
  expect(slot).toBeGreaterThanOrEqual(0);
  const xiIds = [...loan.xiIds];
  const cover = xiIds[slot]!;
  xiIds[slot] = p.id;
  const state = reload({ ...loan, xiIds });
  return { state, p, cover };
}

it.each([
  ['era2005', 'West Ham', 'Tomas Repka'],
  ['era2015', 'Watford', 'Troy Deeney'],
  ['era2020', 'Manchester City', 'Oleksandr Zinchenko'],
  ['now', 'Crystal Palace', 'Dwight McNeil'],
])('respects the parent fixture for a manager borrowing in %s', (era, parent, name) => {
  const { state, p, cover } = opening(era, 'Everton', parent, name);
  const original = JSON.stringify(state);
  expect(isAvailable(p)).toBe(true);
  expect([...parentLoanAbsences(state)]).toEqual([p.id]);
  expect(matchFacts(state)!.myDanger).not.toContain(p.name);
  const selected = effectiveXIWithSlots(state).map(x => x.p.id);
  expect(new Set(selected).size).toBe(11);
  expect(selected).not.toContain(p.id);
  expect(dismissalPlanPlayers(state).defenders.some(x => x.id === p.id)).toBe(false);
  const stale = reload(playNextEntry(state).state);
  const live = stale.live!;
  expect(live.startXi).toEqual(selected);
  expect(benchForHalftime(stale).some(x => x.id === p.id)).toBe(false);
  expect(makeHalftimeSub(stale, live.onPitch[4], p.id)).toBeNull();
  expect(changeLive(stale, 55, { kind: 'sub', inId: p.id, outId: live.onPitch[4] })).toBeNull();
  expect(changeLive(stale, 55, { kind: 'warmup', playerId: p.id, start: true })).toBeNull();
  const end = resumeMatch(stale, true);
  expect(end.report!.detail!.myRatings.some(r => r.name === p.name)).toBe(false);
  const quick = playNextEntry(state, { skipHalftime: true, benchOrder: {
    outId: cover, inId: p.id, window: 'hour', when: 'any',
  } });
  expect(quick.kind).toBe('match');
  expect(quick.report!.detail!.myRatings.some(r => r.name === p.name)).toBe(false);
  const next = reload(quick.state);
  expect(parentLoanAbsences(next).size).toBe(0);
  expect(next.xiIds).toContain(p.id);
  expect(effectiveXIWithSlots(next).map(x => x.p.id)).toContain(p.id);
  expect(next.squad.find(q => q.id === p.id)).toMatchObject({
    loanFrom: parent, injuryWeeks: p.injuryWeeks, suspendedMatches: p.suspendedMatches,
  });
  expect(JSON.stringify(state)).toBe(original);
});

it('leaves the Italian loanee available and on the report', () => {
  const { state, p } = opening('era2010', 'Udinese', 'Fiorentina', 'Stevan Jovetić');
  expect(parentLoanAbsences(state).size).toBe(0);
  expect(reload(playNextEntry(state).state).live!.startXi).toContain(p.id);
  expect(playNextEntry(state, { skipHalftime: true }).report!.detail!.myRatings.some(x => x.name === p.name)).toBe(true);
});

it('keeps the saved rule on older deals and does not carry the league ban into a cup', () => {
  const { state, p } = opening('era2015', 'Everton', 'Watford', 'Troy Deeney');
  const old = reload({ ...state, managerLoanSquads: undefined });
  expect(playNextEntry(old).state.live!.startXi).toContain(p.id);
  const cup = state.calendar.find(e => e.type === 'cup' && e.cupRound);
  expect(cup).toBeTruthy();
  const current = reload(playNextEntry(state).state);
  const calendar = [...current.calendar];
  calendar[current.live!.week] = cup!;
  expect(parentLoanAbsences({ ...current, calendar }).size).toBe(0);
  expect(parentLoanAbsences(current).has(p.id)).toBe(true);
});
