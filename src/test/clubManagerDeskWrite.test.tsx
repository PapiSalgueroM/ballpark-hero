import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AcademyScreen } from '@/components/club-manager/AcademyScreen';
import { FacilitiesScreen } from '@/components/club-manager/FacilitiesScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { loadCareer, SAVE_KEY, saveCareer, startCareer } from '@/lib/clubManager';
import { facilitiesOf } from '@/lib/clubManagerFacilities';
import { saveFence } from '@/lib/saveFence';

function ClubDesk({ panel }: { panel: 'facilities' | 'academy' }) {
  const game = useClubManager();
  if (game.phase === 'resume') return <button onClick={game.resume}>Resume career</button>;
  if (!game.career) return null;
  return panel === 'facilities'
    ? <FacilitiesScreen career={game.career} onUpgrade={game.buyFacility} />
    : <AcademyScreen career={game.career} onUpgrade={game.upgradeFacility} onHire={game.sendScout}
        onRecall={game.callScoutHome} onPromote={game.promote} onRelease={game.release} />;
}

async function open(panel: 'facilities' | 'academy') {
  const view = render(<ClubDesk panel={panel} />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  return view;
}

function refuseSave(button: HTMLElement) {
  const setItem = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === SAVE_KEY) throw new DOMException('Storage is full', 'QuotaExceededError');
    setItem.call(this, key, value);
  });
  try {
    fireEvent.click(button);
    expect(refusal).toHaveBeenCalledWith(SAVE_KEY, expect.any(String));
  } finally {
    refusal.mockRestore();
  }
}

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
});

it('holds a facility level and its cue until an upgrade is saved', async () => {
  const initial = { ...startCareer('Brentford'), budget: 400 };
  const level = facilitiesOf(initial).trainingGround;
  expect(saveCareer(initial)).toBe(true);
  const view = await open('facilities');
  const ground = view.container.querySelector<HTMLElement>('[data-facility="trainingGround"]')!;
  const button = within(ground).getByRole('button', { name: /Upgrade/ });
  const before = localStorage.getItem(SAVE_KEY);
  refuseSave(button);

  expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  expect(ground).toHaveAttribute('data-facility-level', String(level));
  expect(view.getByTestId('cm-facilities-cue')).toBeEmptyDOMElement();
  fireEvent.click(button);
  expect(ground).toHaveAttribute('data-facility-level', String(level + 1));
  expect(facilitiesOf(loadCareer()!).trainingGround).toBe(level + 1);
  expect(view.getByTestId('cm-facilities-cue')).toHaveTextContent('level ' + (level + 1));
});

it('keeps an academy prospect eligible to sign again after a refused save', async () => {
  const initial = { ...startCareer('Brentford'), budget: 400 };
  const prospect = { id: 'desk-save-prospect', name: 'Fixture Academy Prospect', position: 'CM' as const,
    age: 17, rating: 58, potential: 78, lowGuess: 70, highGuess: 82, source: 'Academy', flag: '', fee: 0.5, season: 1 };
  initial.academy = { recruitment: 5, coaching: 5, facilities: 5, scouts: [], candidates: [],
    prospects: [prospect], lastIntakeSeason: initial.season };
  expect(initial.squad.length).toBeLessThan(30);
  expect(saveCareer(initial)).toBe(true);
  const view = await open('academy');
  const button = view.getByRole('button', { name: /^Sign him: / });
  const before = localStorage.getItem(SAVE_KEY);
  refuseSave(button);

  expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  expect(button).toBeVisible();
  expect(view.queryByTestId('cm-academy-cue')).toBeNull();
  fireEvent.click(button);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY)!);
  const graduate = saved.squad.find((player: { name: string }) => player.name === prospect.name);
  expect(graduate).toMatchObject({ academyGrad: true, role: 'prospect', lastTen: [] });
  expect(loadCareer()?.academy?.prospects).toEqual([]);
  expect(loadCareer()?.squad.some(player => player.name === prospect.name && player.academyGrad)).toBe(true);
  expect(view.getByTestId('cm-academy-cue')).toHaveTextContent('joined the first team');
});
