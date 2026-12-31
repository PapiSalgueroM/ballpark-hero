import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClubManagerNationalLineup } from '@/components/club-manager/ClubManagerNationalLineup';
import { loadCareer, saveCareer, SAVE_KEY, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { defaultNationalSquad, defaultNationalXI, nationalAvailability, nationalPool, selectedNationalXI,
  setNationalSquad, setNationalXI, type NationalSquadRequest } from '@/lib/clubManagerNationalXI';
import { retireCareer } from '@/lib/clubManagerRetire';
import { saveFence } from '@/lib/saveFence';

function setup(keeper = true, starter = true) {
  const year = 2028;
  const base: CareerState = { ...startCareer('Everton'), startYear: 2027,
    nationJob: { nation: 'England', since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
  const pool = nationalPool(base);
  const keeperKey = pool.find(p => p.name === 'Jordan Pickford')!.key;
  const back = pool.find(p => p.name === 'Jarrad Branthwaite')!;
  const eleven = defaultNationalXI(1, pool);
  const first = eleven.findIndex(key => pool.find(p => p.key === key)?.position !== 'GK');
  const forceIn = (index: number, key: string) => {
    const from = eleven.indexOf(key);
    if (from >= 0) eleven[from] = eleven[index];
    eleven[index] = key;
  };
  forceIn(0, keeperKey);
  forceIn(first, back.key);
  const keys = defaultNationalSquad(pool, eleven);
  if (!starter) eleven[first] = keys.find(k => !eleven.includes(k) && pool.find(p => p.key === k)?.position !== 'GK')!;
  const held = setNationalXI(setNationalSquad(base, { year, keys })!, { year, formation: 1, keys: eleven })!;
  const injured = { ...held, squad: held.squad.map(p => p.name === back.name ? { ...p, injuryWeeks: 4 }
    : keeper && p.name === 'Jordan Pickford' ? { ...p, injuryWeeks: 1 } : p) };
  const spare = pool.filter(p => !keys.includes(p.key) && p.club !== base.clubName);
  const alt = spare.find(p => p.position === 'GK')!;
  const cover = spare.find(p => p.position === 'CB')!;
  const replace = (key: string) => key === back.key ? cover.key : keeper && key === keeperKey ? alt.key : key;
  const request = { year, keys: keys.map(replace), replacingFrom: keys };
  return { held, injured, keys, eleven, request, alt, cover, expected: eleven.map(replace), year, back, keeperKey };
}

function reopen(state: CareerState) {
  expect(saveCareer(state)).toBe(true);
  return loadCareer()!;
}

describe('International injury replacements', () => {
  beforeEach(() => { saveFence.release(SAVE_KEY); localStorage.clear(); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); saveFence.release(SAVE_KEY); });

  it('replaces only the two missing starters, keeps the formation and takes those players to the tournament', () => {
    const { injured, expected, request, year, cover, alt } = setup();
    const current = reopen(injured);
    const original = JSON.stringify(current);
    const { injured: absent, eligible } = nationalAvailability(current);
    expect(absent.map(p => p.name)).toEqual(expect.arrayContaining(['Jordan Pickford', 'Jarrad Branthwaite']));
    expect(eligible.every(m => !absent.some(p => p.key === m.key))).toBe(true);
    const changed = setNationalSquad(current, request)!;
    expect(JSON.stringify(current)).toBe(original);
    expect(changed.nationJob!.squad).toEqual({ year, keys: request.keys });
    expect(changed.nationJob!.xi).toEqual({ year, keys: expected, formation: 1 });
    expect(changed.xiIds).toEqual(current.xiIds);
    expect(changed.squad).toEqual(current.squad);
    const saved = reopen(changed);
    expect(setNationalSquad(saved, request)).toBeNull();
    const selected = selectedNationalXI(saved, year)!;
    expect(selected.xi.map(p => p.key)).toEqual(expected);
    expect(selected.squad!.filter(p => p.position === 'GK')).toHaveLength(3);
    const summer = startNextSeason(saved);
    expect(summer.nationCampaign!.xi!.players.map(p => p.name)).toEqual(selected.xi.map(p => p.name));
    const names = summer.nationCampaign!.squad!.map(p => p.name);
    expect(names).toHaveLength(26);
    expect(names).toEqual(expect.arrayContaining([cover.name, alt.name]));
    expect(names).not.toContain('Jordan Pickford');
    expect(names).not.toContain('Jarrad Branthwaite');
    expect(reopen(summer).nationCampaign!.xi).toEqual(summer.nationCampaign!.xi);
  });

  it('replaces a reserve without changing any starter or the club team', () => {
    const { injured, request } = setup(false, false);
    const changed = setNationalSquad(injured, request)!;
    expect(changed.nationJob!.xi).toEqual(injured.nationJob!.xi);
    expect(changed.nationJob!.squad!.keys).toEqual(request.keys);
    expect(changed.squad).toBe(injured.squad);
  });

  it('rejects stale, incomplete, duplicate, swapped and non-injury edits without altering the originals', () => {
    const { injured, held, request, keys, keeperKey, back } = setup();
    const changed = (a: number, b: number) => {
      const swapped = [...request.keys];
      [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
      return { ...request, keys: swapped };
    };
    const clean = keys.map((key, index) => key === request.keys[index] ? index : -1).filter(i => i >= 0);
    const before = JSON.stringify(injured);
    for (const invalid of [{ ...request, year: 2030 }, { ...request, replacingFrom: [...keys].reverse() },
      { ...request, keys }, { ...request, keys: request.keys.slice(1) },
      { ...request, keys: [...request.keys.slice(0, 25), request.keys[0]] },
      changed(clean[0], clean[1]), changed(keys.indexOf(keeperKey), keys.indexOf(back.key))]) {
      expect(setNationalSquad(injured, invalid)).toBeNull();
    }
    expect(setNationalSquad(held, request)).toBeNull();
    expect(setNationalSquad(retireCareer(injured)!, request)).toBeNull();
    expect(JSON.stringify(injured)).toBe(before);
  });

  it('requires a keeper and an outfielder, retains a failed edit and commits the same saved XI on retry', () => {
    const { injured, year, cover, alt, request, expected } = setup();
    const saved = reopen(injured);
    let attempts = 0;
    const commit = vi.fn((input: NationalSquadRequest | null) => {
      expect(input).toEqual(request);
      const next = setNationalSquad(saved, input)!;
      return ++attempts > 1 && saveCareer(next);
    });
    const view = render(<ClubManagerNationalLineup career={saved} year={year} name="Euros" onBack={vi.fn()}
      onSave={vi.fn()} onSaveSquad={commit} />);
    const gk = screen.getByRole('combobox', { name: 'Replace Jordan Pickford' });
    const cb = screen.getByRole('combobox', { name: 'Replace Jarrad Branthwaite' });
    const confirm = screen.getByRole('button', { name: 'Confirm replacements' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    expect(within(gk).queryByText(new RegExp(cover.name))).toBeNull();
    expect(within(cb).queryByText(new RegExp(alt.name))).toBeNull();
    fireEvent.change(gk, { target: { value: alt.key } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(cb, { target: { value: cover.key } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t save');
    expect(loadCareer()!.nationJob!.squad!.keys).toEqual(request.replacingFrom);
    fireEvent.click(confirm);
    expect(commit).toHaveBeenCalledTimes(2);
    const updated = loadCareer()!;
    expect(updated.nationJob!.xi!.keys).toEqual(expected);
    view.rerender(<ClubManagerNationalLineup career={updated} year={year} name="Euros" onBack={vi.fn()}
      onSave={vi.fn()} onSaveSquad={commit} />);
    expect(screen.queryByText('Injury replacements')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('saved for 2028');
    expect(screen.getAllByLabelText(/National shirt/).map(el => (el as HTMLSelectElement).value)).toEqual(expected);
  });
});
