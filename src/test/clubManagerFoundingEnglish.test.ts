// @vitest-environment node
import { afterEach, beforeAll, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  careerLeagueOf, customBoardPreview, engineRegistrations, loadCareer, managerJobAvailable,
  openingBoardClub, openingEnglishField, sponsorOffers, restoreEngineRegistrations, squadXIAvg, startCareer, validateCustomClubName, type CustomClubSpec,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { openFoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { keyedRng } from '@/lib/keyedRng';

const before = engineRegistrations();
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  Math.random = random;
  restoreEngineRegistrations(before);
});

function start(leagueId: string, current = true, windowTier = current) {
  restoreEngineRegistrations(before);
  Math.random = keyedRng('founder-cup|9');
  const club: CustomClubSpec = {
    name: 'Rowan Borough', stadium: 'Rowan Park', leagueId, identity: 'balanced', budgetTier: 'small',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' }, replacedClub: '',
  };
  club.replacedClub = customBoardPreview(club, 'era2020').replaced!;
  const rules = {
    ...CAREER_RULES,
    foundingEnglishLeague: current ? CAREER_RULES.foundingEnglishLeague : undefined,
    foundingWindowTier: windowTier ? CAREER_RULES.foundingWindowTier : undefined,
  };
  let draft = openFoundingMarket(club, 'era2020', 9, undefined, rules)!;
  for (const pick of foundingBudgetPlan(draft)!.picks) draft = draft.sign(pick)!;
  return draft.finish()!;
}

it('keeps opening strength through a reload and reads prior clubs under their existing rules', () => {
  // The previous edition recorded the board's opening XI only.
  const state = start('premier2020', true, false);
  expect(state.customClub!.marketTier).toBeUndefined();
  const opening = squadXIAvg(state.squad);
  expect(state.customClub!.boardOpeningXI).toBe(opening);
  const improved = { ...state, squad: state.squad.map(p => ({ ...p, rating: 85 })) };
  const original = openingBoardClub(state);
  expect(original).toBeDefined();
  const restored = loadCareer(JSON.stringify(improved))!;
  expect(openingBoardClub(restored)).toEqual(original);
  expect(engineRegistrations().custom?.xi).toBe(85);
  for (const bad of [-1, 0, 100, 75.25, '78', null]) {
    expect(loadCareer(JSON.stringify({ ...improved, customClub: { ...state.customClub, boardOpeningXI: bad } }))).toBeNull();
  }
  const legacy = { ...state.customClub };
  delete legacy.boardOpeningXI;
  expect(loadCareer(JSON.stringify({ ...improved, customClub: legacy }))!.customClub!.boardOpeningXI).toBeUndefined();
  expect(engineRegistrations().custom?.xi).toBe(85);
});

it('holds season strength and the current recruiting tier when an improved squad reopens', () => {
  const state = start('premier2020');
  const opening = openingBoardClub(state)!;
  expect(state.customClub!.marketTier).toBe(opening.tier);
  expect(opening.tier).toBeGreaterThan(1);
  const improved = { ...state, squad: state.squad.map(p => ({ ...p, rating: 85 })) };
  const terms = sponsorOffers(improved);
  const restored = loadCareer(JSON.stringify(improved))!;
  expect(squadXIAvg(restored.squad)).toBe(85);
  expect(engineRegistrations().custom?.xi).toBe(state.customClub!.boardOpeningXI);
  expect(openingBoardClub(restored)).toEqual(opening);
  expect(sponsorOffers(restored)).toEqual(terms);
  expect(restored.customClub).toEqual(state.customClub);
  const spec = state.customClub!;
  for (const bad of [-1, 0, 5, 2.25, '3', null]) {
    expect(loadCareer(JSON.stringify({ ...improved, customClub: { ...spec, marketTier: bad } }))).toBeNull();
  }
  expect(loadCareer(JSON.stringify({ ...improved, customClub: { ...spec, boardOpeningXI: undefined } }))).toBeNull();
});

it('replaces one club and keeps both tables personal to a new English career', () => {
  const field = openingEnglishField('era2020')!;
  const current = start('premier2020');
  const earlier = start('premier2020', false);
  const real = current.customClub!.replacedClub;
  expect(real).toBe('West Brom');
  expect(openingEnglishField('era2020')).toEqual(field);
  const restored = loadCareer(JSON.stringify(current))!;
  expect(restored.customClub!.foundingEnglishLeague).toBe(1);
  expect(restored.leagueOverrides!.premier2020).toEqual(field.premier2020.map(c => c === real ? current.clubName : c));
  expect(restored.leagueOverrides!.championship2020).toEqual(field.championship2020);
  expect(managerJobAvailable(restored, real)).toBe(false);
  expect(managerJobAvailable(restored, 'Reading')).toBe(true);
  const legacy = loadCareer(JSON.stringify(earlier))!;
  expect(legacy.historicalEnglishPyramid).toBeUndefined();
  expect(legacy.leagueOverrides).toBeUndefined();
  expect(legacy.customClub).toEqual(earlier.customClub);
  expect(legacy.squad.map(p => p.id)).toEqual(earlier.squad.map(p => p.id));
  expect(legacy.budget).toBe(earlier.budget);
  expect(careerLeagueOf(restored).clubs).toEqual(restored.leagueOverrides!.premier2020);
});

it('rejects duplicate slots, broken markers, missing tables and a forged destination', () => {
  const s = start('premier2020');
  const lower = s.leagueOverrides!.championship2020;
  for (const changes of [
    { customClub: { ...s.customClub, foundingEnglishLeague: undefined } },
    { customClub: { ...s.customClub, foundingEnglishLeague: 2 } },
    { customClub: { ...s.customClub, leagueId: 'championship2020' } },
    { customClub: { ...s.customClub, replacedClub: 'Arsenal' } },
    { leagueOverrides: { ...s.leagueOverrides, championship2020: [s.clubName, ...lower.slice(1)] } },
    { world: { ...s.world, championship2020: undefined } },
    { historicalEnglishPyramid: undefined, leagueOverrides: undefined },
  ]) expect(loadCareer(JSON.stringify({ ...s, ...changes }))).toBeNull();
  expect(loadCareer(JSON.stringify(s))!.clubName).toBe(s.clubName);
});

it('protects clubs in the four Championship draws from duplicate names', () => {
  for (const year of [2005, 2010, 2015, 2020]) {
    const teams = openingEnglishField('era' + year)!['championship' + year];
    for (const name of teams) expect(validateCustomClubName(name), name).toBeTruthy();
  }
  expect(validateCustomClubName('Reading FC')).toBeTruthy();
});

it('keeps generated squads and other historical leagues on their original rules', () => {
  const spain = start('laliga2020');
  const spec = { ...spain.customClub!, leagueId: 'premier2020', foundingEnglishLeague: 1 as const };
  const generated = startCareer(spec.name, 'era2020', spec, undefined, undefined, undefined, CAREER_RULES);
  for (const state of [spain, generated]) {
    expect(state.customClub!.foundingEnglishLeague).toBeUndefined();
    expect(state.historicalEnglishPyramid).toBeUndefined();
    expect(state.leagueOverrides).toBeUndefined();
  }
  expect(generated.squad).toHaveLength(24);
  expect(generated.customClub!.marketTier).toBeUndefined();
});
