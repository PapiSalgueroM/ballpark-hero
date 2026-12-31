import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyForNationJob, buildMarket, buyPlayer, generatedRosterNation, loadCareer, startCareer,
  startNextSeason, takeNationJob, trimCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';
import { rosterFederation } from '@/lib/clubManagerInternationals';
import {
  defaultNationalSquad, defaultNationalXI, nationalPool, selectedNationalXI, setNationalSquad, setNationalXI,
} from '@/lib/clubManagerNationalXI';
import { keyedRng } from '@/lib/keyedRng';

const reload = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;

// Same club world as the saved national team depth cases. Appointments are
// accepted through the federation rather than setting a selection rule here.
function invited(nationality: string): CareerState {
  const base = startCareer('Everton');
  const career = {
    ...base, startYear: 2027,
    manager: { name: 'Test Manager', nationality, background: 'exPlayer' as const, style: 'balanced' as const },
    careerStats: { ...base.careerStats, played: 200, wins: 130, draws: 40, losses: 30 },
    trophies: [1, 2, 3].map(season => ({ season, name: 'League', emoji: '🏆' })),
  };
  const active = takeNationJob(career);
  expect(active.nationJob?.nation).toBe(nationality);
  return active;
}

describe('National call-ups from the transfer market', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('national slot audit'));
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it('applies the same country rule to a manager who earns the post by application', () => {
    const base = startCareer('Arsenal');
    const career = {
      ...base, season: 4,
      history: [1, 2, 3].map(season => ({ season, club: base.clubName, position: 3, points: 71, trophies: [] })),
      careerStats: { ...base.careerStats, played: 135, wins: 90, draws: 20, losses: 25 },
    };
    expect(applyForNationJob({ ...career, careerStats: { ...career.careerStats, wins: 89 } })).toBeNull();
    const offer = applyForNationJob(career);
    expect(offer?.nationApplication).toMatchObject({ status: 'offered', nation: 'England' });
    const active = reload(takeNationJob(offer!));
    expect(active.nationJob).toMatchObject({ nation: 'England', marketCountries: 1 });
    expect(nationalPool(active).some(p => p.generated && p.club)).toBe(true);
  });

  it('does not infer a real player’s country or override a generated player’s stored country', () => {
    const roster = worldRosterFor(invited('Finland'), 'Wrexham');
    const real = roster.find(p => !p.g)!;
    const generated = roster.find(p => p.g && p.p === 'GK')!;
    expect(generatedRosterNation(real, 'Wrexham', 'now')).toBeUndefined();
    expect(generatedRosterNation(generated, 'Wrexham', 'now')).toBe('Finland');
    expect(generatedRosterNation(generated, 'Unknown club', 'now')).toBeUndefined();
    expect(generatedRosterNation({ ...generated, nation: 'Ghana' }, 'Wrexham', 'now')).toBe('Ghana');
  });

  it('reserves all three goalkeeper places even if only one keeper is available', () => {
    const state = invited('Morocco');
    const pool = nationalPool(state);
    const xi = defaultNationalXI(0, pool);
    const squad = defaultNationalSquad(pool, xi);
    expect(squad).toHaveLength(24);
    expect(squad).toEqual(expect.arrayContaining(xi));
    expect(pool.filter(p => squad.includes(p.key) && p.position === 'GK')).toHaveLength(1);
    expect(setNationalSquad(state, { year: 2028, keys: squad })).toBeNull();
    const noKeepers = pool.filter(p => p.position !== 'GK');
    expect(defaultNationalSquad(noKeepers, [])).toHaveLength(23);
    expect(setNationalSquad(state, { year: 2028, keys: noKeepers.slice(0, 26).map(p => p.key) })).toBeNull();
  });

  it('keeps the selected keeper through a club transfer and reload, then reports his injury', () => {
    const state = invited('Morocco');
    const before = JSON.stringify(state);
    const keeper = nationalPool(state).find(p => p.position === 'GK')!;
    expect(keeper).toMatchObject({ generated: true });
    expect(keeper.origin).toBeUndefined();
    const card = buildMarket(state).find(p => p.name === keeper.name && p.club === keeper.club)!;
    expect(card.generated).toBe(true);
    expect(rosterFederation(card.nation!)).toBe('Morocco');
    const keys = defaultNationalXI(0, nationalPool(state));
    expect(keys[0]).toBe(keeper.key);
    const chosen = setNationalXI(state, { year: 2028, formation: 0, keys })!;
    expect(JSON.stringify(state)).toBe(before);
    const moved = reload(buyPlayer(chosen, card)!);
    expect(moved.squad.find(p => p.name === keeper.name)?.nation).toBe(card.nation);
    expect(nationalPool(moved).filter(p => p.key === keeper.key)).toHaveLength(1);
    expect(selectedNationalXI(moved, 2028)?.xi[0]).toMatchObject({ key: keeper.key, club: 'Everton', generated: true });
    const hurt = reload({ ...moved, squad: moved.squad.map(p => p.name === keeper.name ? { ...p, injuryWeeks: 2 } : p) });
    expect(selectedNationalXI(hurt, 2028)).toBeNull();
    expect(nationalPool(hurt).some(p => p.name === keeper.name)).toBe(false);
    expect(nationalPool({ ...moved, retiredNames: [keeper.name] }).some(p => p.key === keeper.key)).toBe(false);
    expect(nationalPool({ ...moved, nationJob: { ...moved.nationJob!, nation: 'England' } }).some(p => p.key === keeper.key)).toBe(false);
  });

  it('keeps an old job’s pool through settlement, then enables market players for the next campaign', () => {
    const old = invited('England');
    delete old.nationJob!.marketCountries;
    const legacy = reload(old);
    expect(legacy.nationJob?.marketCountries).toBeUndefined();
    const listed = nationalPool(legacy);
    const modern = nationalPool({ ...legacy, nationJob: { ...legacy.nationJob!, marketCountries: 1 } });
    expect(modern.length).toBeGreaterThan(listed.length);
    expect(modern).toEqual(expect.arrayContaining(listed));
    const keys = defaultNationalXI(0, listed);
    const players = defaultNationalSquad(listed, keys);
    const saved = reload(setNationalXI(setNationalSquad(legacy, { year: 2028, keys: players })!,
      { year: 2028, formation: 0, keys })!);
    expect(saved.nationJob?.marketCountries).toBeUndefined();
    const next = reload(startNextSeason(saved));
    expect(next.nationCampaign?.xi?.players.map(p => p.name)).toEqual(keys.map(k => listed.find(p => p.key === k)!.name));
    expect(next.nationCampaign?.squad?.map(p => p.name)).toEqual(players.map(k => listed.find(p => p.key === k)!.name));
    expect(next.nationJob?.marketCountries).toBe(1);
    expect(next.nationJob?.xi).toBeUndefined();
    expect(next.nationJob?.squad).toBeUndefined();
  });

  it('records generated players on the squad and XI without assigning a dual-national debut', () => {
    const active = invited('England');
    const pool = nationalPool(active);
    const keeper = pool.find(p => p.generated && p.position === 'GK')!;
    const keys = defaultNationalXI(0, pool);
    keys[0] = keeper.key;
    const squad = setNationalSquad(active, { year: 2028, keys: defaultNationalSquad(pool, keys) })!;
    const team = reload(setNationalXI(squad, { year: 2028, formation: 0, keys })!);
    const next = reload(startNextSeason(team));
    const marked = { name: keeper.name, generated: true };
    expect(next.nationCampaign?.xi?.players[0]).toMatchObject(marked);
    expect(next.nationCampaign?.squad).toContainEqual(expect.objectContaining(marked));
    expect(next.nationCampaign?.committed).toBeUndefined();
    expect(next.nationalCommitments).toBeUndefined();
  });
});
