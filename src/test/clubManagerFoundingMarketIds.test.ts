// @vitest-environment node
import { afterEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { customBoardPreview, engineRegistrations, loadCareer, restoreEngineRegistrations, type CustomClubSpec } from '@/lib/clubManager';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { openFoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { keyedRng } from '@/lib/keyedRng';

const before = engineRegistrations();
const originalRandom = Math.random;
afterEach(() => {
  Math.random = originalRandom;
  restoreEngineRegistrations(before);
});

function build(current: boolean) {
  restoreEngineRegistrations(before);
  Math.random = keyedRng('founding-intake');
  const club: CustomClubSpec = { name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'premier',
    budgetTier: 'mid', identity: 'balanced', replacedClub: '', foundingAcademyIds: 1,
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' } };
  club.replacedClub = customBoardPreview(club, 'now').replaced!;
  const rules = current ? CAREER_RULES : { ...CAREER_RULES, foundingAcademyIds: undefined };
  let draft = openFoundingMarket(club, 'now', 150, undefined, rules)!;
  for (const player of foundingBudgetPlan(draft)!.picks) draft = draft.sign(player)!;
  return draft.finish()!;
}

it('lets the career rules choose the ID edition and keeps the original signings across a reload', () => {
  const current = build(true);
  const older = build(false);
  expect(current.customClub!.foundingAcademyIds).toBe(1);
  expect(older.customClub!.foundingAcademyIds).toBeUndefined();
  expect(current.squad.map(p => p.id)).toEqual(older.squad.map(p => p.id));
  for (const state of [current, older]) {
    const saved = JSON.stringify(state);
    const held = loadCareer(saved)!;
    expect(held.customClub).toEqual(state.customClub);
    expect(held.squad.map(p => p.id)).toEqual(state.squad.map(p => p.id));
    expect(held.budget).toBe(state.budget);
    expect(held.worldSeed).toBe(state.worldSeed);
  }
});

it('rejects a broken seed, marker or club identity on reload', () => {
  const fresh = build(true);
  for (const overrides of [
    { sandbox: false }, { worldSeed: undefined }, { worldSeed: 0.1 },
    { customClub: { ...fresh.customClub, foundingAcademyIds: 2 } },
    { customClub: { ...fresh.customClub, name: 'Other club' } },
  ]) expect(loadCareer(JSON.stringify({ ...fresh, ...overrides }))).toBeNull();
});
