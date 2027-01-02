// @vitest-environment node
import { afterEach, beforeAll, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  beginLeagueCoachSeason, customBoardPreview, engineRegistrations, ensureAllEraRosters,
  loadCareer, playNextEntry, restoreEngineRegistrations, trimCareer,
  type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { openFoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

const registrations = engineRegistrations();
const random = Math.random;
const clock = Date.now;
beforeAll(ensureAllEraRosters);
afterEach(() => {
  Date.now = clock;
  Math.random = random;
  restoreEngineRegistrations(registrations);
});

function start(year: number, carry = true) {
  restoreEngineRegistrations(registrations);
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = keyedRng('founder-cup|83');
  const era = year ? 'era' + year : 'now';
  const club: CustomClubSpec = {
    name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: year ? 'seriea' + year : 'premier',
    identity: 'balanced', budgetTier: 'mid', replacedClub: '', foundingAcademyCarry: 1,
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
  };
  club.replacedClub = customBoardPreview(club, era).replaced!;
  const rules = carry ? CAREER_RULES : { ...CAREER_RULES, foundingAcademyCarry: undefined };
  let market = openFoundingMarket(club, era, 83, undefined, rules)!;
  for (const player of foundingBudgetPlan(market)!.picks) market = market.sign(player)!;
  return beginLeagueCoachSeason(turnOnNoSack(market.finish()!)!);
}

function reload(s: CareerState) {
  const held = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(held.worldSeed).toBe(s.worldSeed);
  expect(held.budget).toBe(s.budget);
  expect(held.squad.map(p => [p.id, p.name, p.contractYears])).toEqual(s.squad.map(p => [p.id, p.name, p.contractYears]));
  return held;
}

it.each([2005, 2010, 2015, 2020])('keeps the %i historical club intact until the manager leaves', year => {
  const current = reload(start(year));
  const old = reload(start(year, false));
  expect(current.customClub?.foundingAcademyCarry).toBe(1);
  expect(old.customClub?.foundingAcademyCarry).toBeUndefined();
  expect(current.historicalAcademyIds).toBeUndefined();
  expect(old.squad).toEqual(current.squad);
  expect(old.worldSeed).toBe(current.worldSeed);
  expect(old.budget).toBe(current.budget);
});

it('rejects a forged flag in modern or incompatible saves', () => {
  const modern = reload(start(0));
  expect(modern.customClub!.foundingAcademyCarry).toBeUndefined();
  const change = (s: CareerState, fields: object) => loadCareer(JSON.stringify({ ...s, customClub: { ...s.customClub, ...fields } }));
  expect(change(modern, { foundingAcademyCarry: 1 })).toBeNull();
  const fresh = reload(start(2010));
  expect(change(fresh, { foundingAcademyCarry: 2 })).toBeNull();
  expect(change(fresh, { foundingAcademyIds: undefined, boardOpeningXI: undefined, marketTier: undefined })).toBeNull();
  expect(loadCareer(JSON.stringify({ ...fresh, historicalAcademyIds: 1 }))).toBeNull();
});

it.each([true, false])('uses the original rule for an immediate appointment (carry %s)', carry => {
  let s = reload(start(2010, carry));
  for (let i = 0; i < 5; i++) s = playNextEntry(s, { skipHalftime: true }).state;
  const raw = JSON.stringify(s);
  const open = { club: 'Juventus', league: 'seriea2010', tier: 1 as const,
    season: 1, week: s.week, matchesLeft: 30, roll: 0, status: 'accepted' as const };
  const joined = joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } })!;
  expect(JSON.stringify(s)).toBe(raw);
  expect(joined?.clubName).toBe(open.club);
  const next = reload(joined);
  expect(next.customClub).toBeUndefined();
  expect(next.historicalAcademyIds).toBe(carry ? 1 : undefined);
  expect(next.worldSeed).toBe(s.worldSeed);
  expect(next.leagueClubs).toContain(s.customClub!.replacedClub);
  expect(next.leagueClubs).not.toContain(s.clubName);
});
