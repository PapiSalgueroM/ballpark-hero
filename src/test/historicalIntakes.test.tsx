import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HistoricalArrivals } from '@/components/club-manager/HistoricalArrivals';
import { careerPlayers } from '@/data/careerPlayers';
import { HISTORICAL_INTAKES, historicalCalendar } from '@/data/historicalIntakes';
import { ensureEraRosters, eraRostersRaw } from '@/lib/clubManagerEras';
import {
  buildMarket, buyPlayer, historicalArrivalSearch, historicalClass, loadCareer, registerLeagueOverrides, SAVE_KEY, saveCareer, setHistoricalIntake,
  signHistoricalGraduate, startCareer, startNextSeason, wageBill, worldRosterFor, worldYear, type CareerState,
} from '@/lib/clubManager';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { saveFence } from '@/lib/saveFence';

const eras = ['era2005', 'era2010', 'era2015', 'era2020'];
const striker = 'Kylian Mbappé';
const winger = 'Lamine Yamal';
const advance = (career: CareerState) => startNextSeason({
  ...career, pendingSummary: { season: career.season, club: career.clubName, position: 3 } as NonNullable<CareerState['pendingSummary']>,
});

function club(name: string, era: string) {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  return { ...startCareer(name, era), wageCap: 5000, budget: 500 };
}
beforeAll(async () => {
  await Promise.all(eras.map(ensureEraRosters));
}, 90000);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

describe('Club Manager historical arrivals', () => {
  it('matches the first listed senior season and club for every name and verifies opening roster gaps across all four eras', () => {
    const unique = new Set<string>();
    let eligible = 0;
    for (const [year, club, name, age, , , rating, potential] of HISTORICAL_INTAKES) {
      // Use the name on Club Manager's other rosters when the archive
      // lists a spelling variant or family name first.
      const aliases: Record<string, string> = { 'Christian Pulisic': 'Cristian Pulisic', 'Heung-min Son': 'Son Heung-min' };
      const archived = careerPlayers.find(p => p.name === (aliases[name] ?? name))!;
      expect(archived.career[0], name).toMatchObject({ season: year + '-' + (year + 1), club });
      expect(archived.career[0].appearances).toBeGreaterThan(0);
      expect(unique.has(name)).toBe(false);
      unique.add(name);
      expect(age).toBeGreaterThanOrEqual(15);
      expect(rating).toBeLessThan(potential);
      for (const eraId of eras) {
        const startYear = Number(eraId.slice(3));
        if (year < startYear) continue;
        if (name === 'Heung-min Son' && startYear === 2010) {
          expect(eraRostersRaw(eraId).Hamburg.filter(p => p.n === name)).toHaveLength(1);
          continue;
        }
        const c = { eraId, startYear, season: year - startYear + 1, clubName: 'Arsenal', squad: [] } as unknown as CareerState;
        expect(historicalClass(c).filter(p => p.name === name), name + ' ' + eraId).toHaveLength(1);
        eligible++;
      }
    }
    console.log('Archived arrivals and eligible season/era pairs', unique.size, eligible);
  });

  it('keeps Hamburg’s original 2010 player instead of adding a duplicate under another name order', () => {
    const old = club('Chelsea', 'era2010');
    const active = setHistoricalIntake(old, true)!;
    const son = 'Heung-min Son';
    expect(historicalClass(active).some(p => p.name === son)).toBe(false);
    expect(active.historicalIntake!.joined).not.toContain(son);
    expect(worldRosterFor(active, 'Hamburg').filter(p => p.n === son)).toEqual(worldRosterFor(old, 'Hamburg').filter(p => p.n === son));
    expect(buildMarket(active).filter(p => p.name === son || p.name === 'Son Heung-min')).toHaveLength(1);
  });

  it('keeps an existing arrival calendar on reload and pause while new Lens careers can sign Varane', () => {
    const start = club('Lens', 'era2010');
    const name = 'Raphaël Varane';
    expect(historicalCalendar(1)).toHaveLength(31);
    expect(saveCareer({ ...start, historicalIntake: { edition: 1, active: true, joined: [] } })).toBe(true);
    const paused = setHistoricalIntake(loadCareer()!, false)!;
    const resumed = setHistoricalIntake(paused, true)!;
    expect(resumed.historicalIntake?.edition).toBe(1);
    expect(historicalArrivalSearch(resumed, n => n === name)).toEqual([]);
    expect(signHistoricalGraduate(resumed, name)).toBeNull();
    expect(historicalClass(resumed).map(p => p.name)).toEqual(['Álvaro Morata']);
    const fresh = setHistoricalIntake(start, true)!;
    expect(fresh.historicalIntake?.edition).toBe(2);
    expect(historicalArrivalSearch(fresh, n => n === name)).toEqual([{ season: 2010, club: 'Lens', name }]);
    const signed = signHistoricalGraduate(fresh, name)!;
    expect(signed.squad.filter(p => p.name === name)).toMatchObject([{ age: 17, position: 'CB', nation: 'France' }]);
    expect(saveCareer(signed)).toBe(true);
    const reopened = loadCareer()!;
    expect(reopened.historicalIntake).toEqual(signed.historicalIntake);
    expect(signHistoricalGraduate(reopened, name)).toBeNull();
    expect(historicalArrivalSearch(reopened, n => n === name)).toEqual([]);
  });

  it('keeps a 2005 Barcelona save tied to its own squads after a live roster update', () => {
    const old = club('Barcelona', 'era2005');
    const signed = setHistoricalIntake(old, true)!;
    const roster = JSON.stringify(signed.squad);
    const projected = worldRosterFor(signed, 'Barcelona');
    const current = eraRostersRaw('now');
    const original = current.Barcelona;
    expect(saveCareer(signed)).toBe(true);
    try {
      current.Barcelona = [{ ...original[0], n: 'Live roster change', r: 99 }];
      expect(eraRostersRaw('now').Barcelona[0].n).toBe('Live roster change');
      const resumed = loadCareer()!;
      expect(JSON.stringify(resumed.squad)).toBe(roster);
      expect(worldRosterFor(resumed, 'Barcelona')).toEqual(projected);
      expect(resumed.squad.some(p => p.name === winger)).toBe(false);
      expect(resumed.eraId).toBe('era2005');
    } finally { current.Barcelona = original; }
  });

  it('registers a Monaco graduate once, charges wages and rejects a full squad, unaffordable wages and duplicate identities', () => {
    const c = club('Monaco', 'era2015');
    const before = JSON.stringify(c);
    const rng = vi.spyOn(Math, 'random').mockClear();
    const active = setHistoricalIntake(c, true)!;
    expect(JSON.stringify(c)).toBe(before);
    expect(rng).not.toHaveBeenCalled();
    expect(active.squad).toEqual(c.squad);
    expect(setHistoricalIntake(active, true)).toBeNull();
    expect(signHistoricalGraduate({ ...active, wageCap: 0 }, striker)).toBeNull();
    const full = { ...active, squad: Array(30).fill(c.squad[0]) };
    expect(signHistoricalGraduate(full, striker)).toBeNull();
    expect(signHistoricalGraduate({ ...active, retiredNames: ['Kylian Mbappe'] }, striker)).toBeNull();
    expect(signHistoricalGraduate(active, 'Marcus Rashford')).toBeNull();
    const signed = signHistoricalGraduate(active, striker)!;
    const debut = signed.squad.find(p => p.name === striker)!;
    expect(debut).toMatchObject({ age: 16, position: 'ST', contractYears: 3, nation: 'France', isYouth: false });
    expect(debut.generated).toBeFalsy();
    expect(wageBill(signed)).toBe(wageBill(active) + debut.wage!);
    expect(signed.budget).toBe(c.budget);
    expect(signHistoricalGraduate(signed, striker)).toBeNull();
    expect(worldRosterFor(signed, 'Monaco').filter(p => p.n === striker)).toHaveLength(1);
    expect(buildMarket(signed).find(p => p.name === striker)).toBeUndefined();
    const saved = setHistoricalIntake(signed, false)!;
    expect(saveCareer(saved)).toBe(true);
    const resumed = loadCareer()!;
    const again = setHistoricalIntake(resumed, true)!;
    expect(signHistoricalGraduate(again, striker)).toBeNull();
    expect(worldRosterView(again)!.records.filter(r => r.origin.name === striker)).toHaveLength(1);
    const future = advance(again);
    expect(future.squad.find(p => p.name === striker)).toMatchObject({ age: 17, contractYears: 2 });
  });

  it('places arrivals on the real market and transfers their ledger identity, country and development ceiling', () => {
    const start = club('Arsenal', 'era2015');
    expect(buildMarket(start).some(p => p.name === striker)).toBe(false);
    const c = setHistoricalIntake(start, true)!;
    const player = buildMarket(c).find(p => p.name === striker)!;
    expect(player).toMatchObject({ club: 'Monaco', age: 16, nation: 'France', potential: 95 });
    const bought = buyPlayer(c, player)!;
    expect(bought.budget).toBeLessThan(c.budget);
    expect(bought.squad.find(p => p.name === striker)).toMatchObject({ nation: 'France', potential: 95, worldRosterKey: player.worldRosterKey });
    expect(worldRosterFor(bought, 'Monaco').some(p => p.n === striker)).toBe(false);
    expect(buildMarket(bought).some(p => p.name === striker)).toBe(false);
    expect(saveCareer(bought)).toBe(true);
    const resumed = loadCareer()!;
    expect(worldRosterView(resumed)?.records.find(r => r.key === player.worldRosterKey)?.owner).toBe('Arsenal');
    expect(worldRosterFor(resumed, 'Monaco').some(p => p.n === striker)).toBe(false);
  });

  it('brings Barcelona the 2022 class after two summers and leaves paused, modern and damaged worlds untouched', () => {
    const base = club('Barcelona', 'era2020');
    expect(setHistoricalIntake({ ...base, eraId: 'now' }, true)).toBeNull();
    expect(setHistoricalIntake({ ...base, worldRoster: {} as NonNullable<CareerState['worldRoster']> }, true)).toBeNull();
    const active = setHistoricalIntake(base, true)!;
    expect(signHistoricalGraduate(active, winger)).toBeNull();
    const second = advance(active);
    expect(second.historicalIntake!.joined).toContain('Bradley Barcola');
    expect(signHistoricalGraduate(second, winger)).toBeNull();
    const third = advance(second);
    expect(worldYear(third)).toBe(2022);
    expect(signHistoricalGraduate(third, winger)?.squad.find(p => p.name === winger)).toMatchObject({ age: 15, nation: 'Spain', rating: 67 });
    const off = advance(setHistoricalIntake(active, false)!);
    expect(off.historicalIntake!.joined).not.toContain('Bradley Barcola');
    expect(off.historicalIntake!.joined).toContain('Cole Palmer');
    const untouched = advance(base);
    expect(untouched.historicalIntake).toBeUndefined();
    const late = setHistoricalIntake(untouched, true)!;
    expect(late.historicalIntake!.joined).toEqual(['Bradley Barcola']);
  });

  it('asks before activating, can cancel, shows a failed save and discards stale confirmation after a slot change', () => {
    const career = club('Monaco', 'era2015');
    const onCommit = vi.fn(() => false);
    const ui = render(<HistoricalArrivals career={career} onCommit={onCommit} onSearch={vi.fn()} />);
    fireEvent.click(ui.getByText(/Historical arrivals · Off/));
    fireEvent.click(ui.getByText('Set up historical arrivals'));
    fireEvent.click(ui.getByText('Cancel'));
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.click(ui.getByText('Set up historical arrivals'));
    fireEvent.click(ui.getByText('Enable arrivals'));
    expect(ui.getByRole('alert')).toHaveTextContent('Could not save');
    ui.rerender(<HistoricalArrivals career={{ ...career }} onCommit={onCommit} onSearch={vi.fn()} />);
    expect(ui.queryByText('Enable arrivals')).toBeNull();
  });
});
