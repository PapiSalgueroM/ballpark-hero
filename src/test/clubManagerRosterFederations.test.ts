import { afterEach, describe, expect, it, vi } from 'vitest';
import { nationalityOf } from '@/data/playerNationalities';
import { FORMATIONS, loadCareer, startCareer, startNextSeason, trimCareer, type CareerState } from '@/lib/clubManager';
import { ensureAllEraRosters, eraRosters } from '@/lib/clubManagerEras';
import { confedOfNation, rosterFederation } from '@/lib/clubManagerInternationals';
import { defaultNationalSquad, defaultNationalXI, nationalAvailability, nationalPool, resolveNationalSquad,
  selectedNationalXI, setNationalSquad, setNationalXI } from '@/lib/clubManagerNationalXI';
import { keyedRng } from '@/lib/keyedRng';
import { NATION_CONFED } from '@/lib/soccerInternational';

const names = new Map([
  ['Türkiye', 'Turkey'], ["Cote d'Ivoire", 'Ivory Coast'], ['Korea, South', 'South Korea'],
  ['Bosnia-Herzegovina', 'Bosnia & Herzegovina'], ['Curacao', 'Curaçao'],
]);
const job = (nation: string) => ({ nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null });

describe('Club Manager roster and federation names', () => {
  afterEach(() => vi.restoreAllMocks());

  it('matches actual roster labels and retains the association and confederation of each known team', async () => {
    await ensureAllEraRosters();
    for (const [team, confed] of Object.entries(NATION_CONFED)) {
      expect(rosterFederation(team)).toBe(team);
      expect(confedOfNation(team)).toBe(confed);
    }
    const counts = new Map<string, number>();
    for (const era of ['now', 'era2005', 'era2010', 'era2015', 'era2020']) {
      for (const p of Object.values(eraRosters(era)).flat()) {
        const raw = nationalityOf(era, p.n);
        if (!raw || !names.has(raw)) continue;
        expect(rosterFederation(raw)).toBe(names.get(raw));
        expect(confedOfNation(rosterFederation(raw)!)).toBe(NATION_CONFED[names.get(raw)!]);
        counts.set(raw, (counts.get(raw) ?? 0) + 1);
      }
    }
    expect([...names.keys()].map(label => counts.get(label))).toEqual([127, 161, 34, 60, 8]);
    // Existing club travel records use the older spelling table.
    for (const key of ["Cote d'Ivoire", 'Curacao', 'Korea, South']) {
      expect(confedOfNation(key)).toBeNull();
      expect(rosterFederation(key)).toBe(names.get(key));
    }
    expect(rosterFederation('United States')).toBe('USA');
    expect(rosterFederation('Korea Republic')).toBe('South Korea');
    expect(rosterFederation("Côte d'Ivoire")).toBe('Ivory Coast');
    expect(rosterFederation('Congo DR')).toBe('DR Congo');
    expect(rosterFederation('Congo')).toBe('Congo');
    for (const unknown of ['', 'Korea', 'Guadeloupe', 'constructor', '__proto__', 'toString']) {
      expect(rosterFederation(unknown)).toBeNull();
      expect(confedOfNation(unknown)).toBeNull();
    }
  });

  it('restores five missing sets without borrowing from another country or editing a player', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('national slot audit'));
    const base = { ...startCareer('Everton'), startYear: 2027 };
    const clubs = JSON.stringify(base);
    for (const [raw, nation] of names) {
      const candidates = nationalPool({ ...base, nationJob: job(nation) });
      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates.every(p => nationalityOf(base.eraId, p.name) === raw)).toBe(true);
      const retired = { ...base, retiredNames: [candidates[0].name], nationJob: job(nation) };
      expect(nationalPool(retired).some(p => p.name === candidates[0].name)).toBe(false);
    }
    expect(JSON.stringify(base)).toEqual(clubs);
    const other = nationalPool({ ...base, nationJob: job('North Korea') });
    expect(other.some(p => nationalityOf(base.eraId, p.name) === 'Korea, South')).toBe(false);
  });

  it('keeps a Turkey squad and national XI through an actual load and tournament, also excluding injured players', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('national slot audit'));
    const base: CareerState = { ...startCareer('Everton'), startYear: 2027, nationJob: job('Turkey') };
    const pool = nationalPool(base);
    expect(pool.map(p => p.name)).toEqual(expect.arrayContaining(['Arda Güler', 'Kenan Yıldız']));
    expect(pool.filter(p => p.position === 'GK').length).toBeGreaterThanOrEqual(3);
    const year = 2028;
    for (const [i] of FORMATIONS.entries()) {
      const lineup = defaultNationalXI(i, pool);
      expect(new Set(lineup).size).toBe(11);
      const keys = defaultNationalSquad(pool, lineup);
      expect(resolveNationalSquad({ year, keys }, pool)).toHaveLength(26);
    }
    const xi = defaultNationalXI(1, pool);
    const squad = defaultNationalSquad(pool, xi);
    const invited = setNationalSquad(base, { year, keys: squad })!;
    const picked = setNationalXI(invited, { year, formation: 1, keys: xi })!;
    const loaded = loadCareer(JSON.stringify(trimCareer(picked)))!;
    expect(selectedNationalXI(loaded, year)!.xi.map(p => p.key)).toEqual(xi);
    expect(startNextSeason(loaded).nationCampaign).toMatchObject({ nation: 'Turkey', year, xi: { formation: '4-4-2' } });
    const local = { ...startCareer('Real Madrid'), startYear: 2027, nationJob: job('Turkey') };
    const injured = { ...local, squad: local.squad.map(p => p.name === 'Arda Güler' ? { ...p, injuryWeeks: 3 } : p) };
    expect(nationalPool(local).some(p => p.name === 'Arda Güler')).toBe(true);
    const check = nationalAvailability(injured);
    expect(check.eligible.some(p => p.name === 'Arda Güler')).toBe(false);
    expect(check.injured.find(p => p.name === 'Arda Güler')?.weeks).toBe(3);
    expect(nationalityOf('era2010', 'Arda Güler')).toBeNull();
  });
});
