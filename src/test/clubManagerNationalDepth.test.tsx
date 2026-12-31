import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClubManagerNationalLineup } from '@/components/club-manager/ClubManagerNationalLineup';
import { loadCareer, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { nationalAvailability, selectedNationalXI, setNationalSquad, setNationalXI,
  type NationalSquadRequest, type NationalXI } from '@/lib/clubManagerNationalXI';
import { keyedRng } from '@/lib/keyedRng';

function open(nation: string, year = 2028) {
  const base: CareerState = { ...startCareer('Everton'), startYear: year - 1,
    nationJob: { nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null } };
  let current = loadCareer(JSON.stringify(trimCareer(base)))!;
  const onSave = vi.fn((plan: NationalXI | null) => {
    const next = setNationalXI(current, plan);
    if (next) current = next;
    return !!next;
  });
  const onSaveSquad = vi.fn((plan: NationalSquadRequest | null) => {
    const next = setNationalSquad(current, plan);
    if (next) current = next;
    return !!next;
  });
  const view = render(<ClubManagerNationalLineup career={current} year={year} name="Tournament"
    onSave={onSave} onSaveSquad={onSaveSquad} onBack={() => {}} />);
  return { view, onSave, onSaveSquad, read: () => loadCareer(JSON.stringify(trimCareer(current)))! };
}
const button = (name: string) => screen.getByRole('button', { name });
const note = () => screen.queryByLabelText('National squad depth');

describe('National squad depth', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('national slot audit'));
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it.each([['Ivory Coast', '1 more goalkeeper'], ['Bosnia & Herzegovina', '1 more outfield player']])(
    'keeps the XI available to %s when 26 places cannot be filled', (nation, needed) => {
      const { read, onSaveSquad } = open(nation);
      expect(note()).toHaveTextContent(needed);
      expect(note()).toHaveTextContent('You can still pick a starting XI');
      fireEvent.click(button('Save starting XI'));
      const saved = read();
      expect(selectedNationalXI(saved, 2028)?.xi).toHaveLength(11);
      expect(saved.nationJob?.squad).toBeUndefined();
      fireEvent.click(button('Pick national call-ups'));
      expect(note()).toHaveTextContent(needed);
      expect(button('Save national squad')).toBeDisabled();
      fireEvent.click(button('Suggest squad'));
      expect(button('Save national squad')).toBeDisabled();
      expect(onSaveSquad).not.toHaveBeenCalled();
    });

  it('reports both shortages and leaves automatic selection alone when there is no keeper', () => {
    const { read, onSave, onSaveSquad } = open('Wales');
    const before = read();
    expect(note()).toHaveTextContent('3 more goalkeepers and 2 more outfield players');
    expect(note()).toHaveTextContent('To pick an XI you need 1 more goalkeeper.');
    expect(button('Save starting XI')).toBeDisabled();
    fireEvent.click(button('Pick national call-ups'));
    expect(button('Save national squad')).toBeDisabled();
    fireEvent.click(button('← Starting XI'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onSaveSquad).not.toHaveBeenCalled();
    expect(read().nationJob).toEqual(before.nationJob);
  });

  it('offers the last available place to a prospect and clears the hint when the squad is complete', () => {
    const { read } = open('Ireland', 2030);
    expect(note()).toHaveTextContent('call up at least 1 dual-national prospect');
    const prospect = nationalAvailability(read()).prospects[0];
    fireEvent.click(button('Pick national call-ups'));
    expect(button('Save national squad')).toBeDisabled();
    fireEvent.click(screen.getByText(/Dual-national prospects/));
    fireEvent.click(button('Add to squad'));
    expect(note()).toBeNull();
    fireEvent.click(button('Save national squad'));
    const state = read();
    expect(state.nationJob?.squad?.keys).toHaveLength(26);
    expect(state.nationJob?.squad?.keys).toContain(prospect.key);
    expect(state.nationalCommitments).toBeUndefined();
  });

  it('shows the selected player’s club below the control and updates the details with each change', () => {
    const { read, view } = open('Turkey');
    expect(note()).toBeNull();
    const list = screen.getAllByLabelText(/National shirt/);
    const pool = nationalAvailability(read()).eligible;
    const detail = () => view.container.querySelectorAll('[data-cm-national-player-detail]');
    expect(detail()).toHaveLength(11);
    const player = pool.find(p => p.club && p.position !== 'GK' && !list.some(el => (el as HTMLSelectElement).value === p.key))!;
    fireEvent.change(list[1], { target: { value: player.key } });
    expect(detail()[1]).toHaveTextContent(player.club!);
  });
});
