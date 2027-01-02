import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stagePitchInput } from '@/components/club-manager/LiveSimScreen';
import { OpponentShape, recordedShape } from '@/components/club-manager/OpponentShape';
import { HalftimeLineups } from '@/components/club-manager/HalftimeLineups';
import { FORMATIONS, playNextEntry, startCareer, type LiveMatch } from '@/lib/clubManager';
import { pitchName, pitchInitials } from '@/lib/cmMatchDisplay';
import { keyedRng } from '@/lib/keyedRng';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('cup sheet')); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('keeps the surname and initials readable across historical roster sources', () => {
  for (const tag of ['EFL', 'Academy', 'Sim', 'Simulated', 'Simulated NL', 'Simulated NL25', 'Simulated U23']) {
    const name = 'Alvaro Abara (' + tag + ')';
    expect(pitchName(name)).toBe('Abara');
    expect(pitchInitials(name)).toBe('AA');
  }
  expect(pitchName('Leo de Jong (Simulated)')).toBe('de Jong');
  expect(pitchName('Wout Boateng (Simulated U23)')).toBe('Boateng');
  expect(pitchInitials('Wout Boateng (Simulated U23)')).toBe('WB');
});

function interval() {
  const result = playNextEntry(startCareer('Chelsea', 'now'));
  if (!result.state.live?.oppXi || !result.state.live.oppBench?.length) throw Error('Missing opponent');
  return result.state;
}

it('finds every starter in the saved shape without revealing second-half changes or rolling any results', () => {
  const state = interval(), live = state.live!, xi = live.oppXi!;
  const formation = FORMATIONS[live.oppFormationIndex!];
  live.oppSubs = [{ minute: 70, off: xi[4].n, on: live.oppBench![0].n }];
  const before = JSON.stringify(state);
  const random = vi.mocked(Math.random);
  random.mockClear();
  const screen = render(<HalftimeLineups career={state} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: live.opponent }));
  expect(screen.container.querySelector('[data-cm-shape]')?.getAttribute('data-cm-shape')).toBe(formation.name);
  const buttons = screen.container.querySelectorAll('[data-cm-start-slot]');
  expect(buttons).toHaveLength(11);
  buttons.forEach((button, i) => {
    expect(button.textContent).toBe(formation.slots[i].label);
    fireEvent.click(button);
    const card = screen.container.querySelector('[data-cm-start-player]')!;
    expect(card.textContent).toContain(xi[i].n);
    expect(card.textContent).toContain(xi[i].r + ' OVR');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
  expect(screen.container.textContent).not.toContain(live.oppBench![0].n);
  expect(JSON.stringify(state)).toBe(before);
  expect(random).not.toHaveBeenCalled();
});

it('never claims a default lineup for missing, short, duplicate or out-of-range sheets', () => {
  const live = interval().live!, xi = live.oppXi!;
  for (const sheet of [{}, { ...live, oppXi: xi.slice(1) }, { ...live, oppXi: [...xi.slice(0, 10), xi[1]] },
    { ...live, oppFormationIndex: 300 }, { ...live, oppFormationIndex: undefined }]) {
    expect(recordedShape(sheet)).toBeNull();
    const view = render(<OpponentShape club={live.opponent} sheet={sheet} />);
    expect(view.container.querySelector('[data-cm-start-slot]')).toBeNull();
    expect(view.container.textContent).toContain('wasn’t recorded');
    view.unmount();
  }
});

it.each([45, 90])('uses the added-time clock for changes and the right player ID for a red at %i', minute => {
  const s = interval(), live = s.live!;
  const xi = live.oppXi!.map((p, i) => ({ ...p, key: 'starter' + i }));
  xi[2].n = xi[1].n;
  const reserve = { ...live.oppBench![0], key: 'reserve' };
  const held: LiveMatch = { ...live, oppXi: xi, oppBench: [reserve], h1OppCards: [], h2OppCards: [],
    oppSubs: [{ minute, plus: 1, off: xi[4].n, offId: xi[4].key, on: reserve.n, onId: reserve.key }] };
  const red = { minute, plus: 2, name: xi[1].n, id: xi[1].key, kind: 'red' as const };
  if (minute === 45) held.h1OppCards = [red];
  else held.h2OppCards = [red];
  const pitch = (plus: number) => stagePitchInput(s, held, null, minute === 45 ? 'first' : 'second', minute, plus, minute + 4).theirs;
  expect(pitch(0).map(p => p.name)).toEqual(xi.map(p => p.n));
  expect(pitch(1).map(p => p.name)).toEqual(xi.map((p, i) => i === 4 ? reserve.n : p.n));
  expect(pitch(2)).toHaveLength(10);
  expect(pitch(2).map(p => p.key)).toEqual(pitch(1).map(p => p.key).filter(key => key !== 'o1'));
});
