import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  careerLeagueOf, careerPlace, ERA_LEAGUES, eraLeagueOf, eraPlayableClubs, fixtureFor, loadCareer, registerLeagueOverrides,
  SAVE_KEY, saveCareer, startCareer, startNextSeason, worldLeagueDefs, type CareerState,
} from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { friendlyOpponentLeagues } from '@/lib/clubManagerFriendlies';
import {
  editedLeagueIdOf, realLeagueIdOf, swapClubs, validWorldEdit, withWorldEdit, worldEditMoves,
} from '@/lib/clubManagerWorldEdit';
import { saveFence } from '@/lib/saveFence';

const editions = ['era2005', 'era2010', 'era2015', 'era2020'];
beforeAll(async () => { await Promise.all(editions.map(ensureEraRosters)); }, 90000);
afterEach(() => {
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

function checkSeason(c: CareerState) {
  const year = c.eraId!.slice(3);
  const me = 'bundesliga' + year, other = 'premier' + year;
  expect(careerLeagueOf(c).id).toBe(me);
  expect(c.leagueClubs).toHaveLength(18);
  expect(c.leagueClubs).toContain('Arsenal');
  expect(c.leagueClubs).not.toContain('Bayern Munich');
  expect(c.realLeagueFixtures).toBeUndefined();
  const fixtures = c.calendar.filter(w => w.type === 'league').map(w => fixtureFor(c, w)!);
  expect(fixtures).toHaveLength(34);
  expect(fixtures.every(f => f?.compLabel.startsWith('Bundesliga'))).toBe(true);
  for (const club of c.leagueClubs.filter(name => name !== c.clubName)) {
    expect(fixtures.filter(f => f.opponent === club).map(f => f.home).sort()).toEqual([false, true]);
  }
  const rivals = c.world![other].table.map(row => row.club);
  expect(rivals).toHaveLength(20);
  expect(rivals).toContain('Bayern Munich');
  expect(rivals).not.toContain('Arsenal');
  expect(c.world![me]).toBeUndefined();
  expect(friendlyOpponentLeagues(c).find(l => l.id === other)?.clubs).toContain('Bayern Munich');
  const memberships = worldLeagueDefs(c).flatMap(l => l.clubs);
  expect(new Set(memberships).size).toBe(memberships.length);
  expect([...memberships].sort()).toEqual(ERA_LEAGUES[c.eraId!].flatMap(l => l.clubs).sort());
}

describe.each(editions)('%s editor', era => {
  const year = era.slice(3);
  const original = 'premier' + year, target = 'bundesliga' + year;
  const swap = () => swapClubs(null, 'Arsenal', 'Bayern Munich', era)!;
  it('scopes swaps, rejects the wrong edition and restores the original board rankings on undo', () => {
    const edit = swap();
    const before = eraPlayableClubs(era, original).map(c => c.name);
    expect(realLeagueIdOf('Arsenal', era)).toBe(original);
    expect(editedLeagueIdOf(edit, 'Arsenal', era)).toBe(target);
    expect(worldEditMoves(edit, era)).toHaveLength(2);
    expect(validWorldEdit(edit, era)).toEqual(edit);
    expect(validWorldEdit(edit)).toBeNull();
    for (const wrong of editions.filter(e => e !== era)) expect(validWorldEdit(edit, wrong)).toBeNull();
    const dupe = { ...edit, [target]: edit[target].map(c => c === 'Arsenal' ? 'Bayern Munich' : c) };
    expect(validWorldEdit(dupe, era)).toBeNull();
    const again = swapClubs(edit, 'Arsenal', 'Barcelona', era)!;
    expect(worldEditMoves(again, era)).toHaveLength(3);
    expect(validWorldEdit(again, era)).toEqual(again);
    expect(swapClubs(edit, 'Arsenal', 'Bayern Munich', era)).toBeNull();
    withWorldEdit(edit, () => {
      expect(eraLeagueOf('Arsenal', era)?.id).toBe(target);
      expect(eraPlayableClubs(era, original).map(c => c.name)).not.toContain('Arsenal');
      const clubs = eraPlayableClubs(era, target);
      expect(clubs.map(c => c.expectation)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
      expect(clubs.find(c => c.name === 'Arsenal')).toBeDefined();
    });
    expect(eraPlayableClubs(era, original).map(c => c.name)).toEqual(before);
    expect(eraLeagueOf('Arsenal', era)?.id).toBe(original);
  });
  it('keeps the original roster and plays the new calendar and tables after a reload and a summer', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.62);
    const originalSave = startCareer('Arsenal', era);
    const edit = swap();
    const c = startCareer('Arsenal', era, undefined, undefined, undefined, edit);
    expect(c.leagueOverrides).toEqual(edit);
    expect(careerPlace(c)).toEqual(careerPlace(originalSave));
    expect(careerPlace(c)?.home).toBe('England');
    expect(c.squad.map(p => p.name)).toEqual(originalSave.squad.map(p => p.name));
    expect(careerLeagueOf(originalSave).id).toBe(original);
    expect(worldLeagueDefs(originalSave).find(l => l.id === target)?.clubs).toContain('Bayern Munich');
    checkSeason(c);
    expect(saveCareer(c)).toBe(true);
    registerLeagueOverrides(null);
    const resumed = loadCareer()!;
    checkSeason(resumed);
    const summer = startNextSeason({ ...resumed,
      pendingSummary: { season: 1, club: 'Arsenal', position: 3 } as NonNullable<CareerState['pendingSummary']>,
    });
    expect(summer.season).toBe(2);
    expect(saveCareer(summer)).toBe(true);
    registerLeagueOverrides(null);
    const next = loadCareer()!;
    checkSeason(next);
    expect(loadCareer(JSON.stringify({ ...next, leagueOverrides: { [original]: edit[original] } }))).toBeNull();
    expect(loadCareer(JSON.stringify({ ...next, leagueClubs: originalSave.leagueClubs }))).toBeNull();
    expect(loadCareer()!.season).toBe(2);
    expect(loadCareer(JSON.stringify(originalSave))!.leagueOverrides).toBeUndefined();
    expect(eraLeagueOf('Arsenal', era)?.id).toBe(original);
  });
});
