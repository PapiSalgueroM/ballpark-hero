import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AcademyScreen } from '@/components/club-manager/AcademyScreen';
import {
  MAX_PROSPECTS, SAVE_KEY, academyFamilyOffer, answerFamilyTrial, loadCareer, promoteProspect,
  saveCareer, startCareer, summerFamilyTrial, type CareerState,
} from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

beforeEach(() => {
  localStorage.clear();
  saveFence.release(SAVE_KEY);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('family-trial-fixture'));
});
afterEach(() => { cleanup(); saveFence.release(SAVE_KEY); vi.restoreAllMocks(); });

function fixture() {
  const career = startCareer('Excelsior');
  const parent = career.squad.filter(p => !p.onLoan).sort((a, b) => b.age - a.age)[0];
  career.squad = career.squad.filter(p => p.id !== parent.id);
  career.budget = 10;
  career.retiredNames = [parent.name];
  career.retiredLastSummer = [{ name: parent.name, age: 37, rating: 95 }];
  career.academy!.prospects = [];
  for (career.season = 2; career.season <= 60; career.season++) {
    const request = summerFamilyTrial(career);
    if (request) {
      career.academy!.familyTrial = request;
      return career;
    }
  }
  throw new Error('No eligible summer');
}

it('keeps the fictional report stable on reload and pays for one academy slot before a separate youth deal', () => {
  const c = fixture();
  const offer = academyFamilyOffer(c)!;
  expect(offer.kid.rating).toBeLessThanOrEqual(63);
  expect(offer.kid.potential).toBeLessThanOrEqual(84);
  expect(offer.kid.age).toBeLessThan(18);
  expect(saveCareer(c)).toBe(true);
  const loaded = loadCareer()!;
  expect(academyFamilyOffer(loaded)).toEqual(offer);
  const next = answerFamilyTrial(loaded, offer.kid.id, true)!;
  expect(next.academy!.prospects).toEqual([offer.kid]);
  expect(next.squad).toEqual(loaded.squad);
  expect(next.budget).toBeCloseTo(c.budget - offer.cost);
  expect(answerFamilyTrial(next, offer.kid.id, true)).toBeNull();
  expect(promoteProspect(next, offer.kid.id, 4)).toBeNull();
  const promoted = promoteProspect(next, offer.kid.id, 3)!;
  expect(promoted.squad.find(p => p.name === offer.kid.name)).toMatchObject({
    academyGrad: true, contractYears: 3, retiredParent: c.retiredLastSummer![0].name,
  });
  expect(promoted.budget).toBe(next.budget);
});

it('respects the books and budget, expires at the deadline, and allows declining for free', () => {
  const c = fixture();
  const { kid } = academyFamilyOffer(c)!;
  expect(summerFamilyTrial({ ...c, retiredLastSummer: [] })).toBeUndefined();
  expect(summerFamilyTrial({ ...c, retiredLastSummer: [{ ...c.retiredLastSummer![0], age: 30 }] })).toBeUndefined();
  const full = { ...c, academy: { ...c.academy!, prospects: Array.from({ length: MAX_PROSPECTS },
    (_, i) => ({ ...kid, id: String(i), name: String(i) })) } };
  for (const blocked of [full, { ...c, budget: 0 }, { ...c, season: c.season + 1 },
    { ...c, clubName: 'Brentford' }, { ...c, transferWindow: null }, { ...c, sacked: true }]) {
    expect(answerFamilyTrial(blocked, kid.id, true)).toBeNull();
  }
  const no = answerFamilyTrial(full, kid.id, false)!;
  expect(no.budget).toBe(c.budget);
  expect(no.academy!.prospects).toEqual(full.academy.prospects);
  expect(academyFamilyOffer(no)).toBeNull();
  expect(academyFamilyOffer(c)).not.toBeNull();
});

it('shows the decision in Academy, and reports failed saves without confirming admission', () => {
  const c = fixture();
  const onCommit = vi.fn((_make: (current: CareerState) => CareerState | null) => false);
  const view = render(<AcademyScreen career={c} onCommit={onCommit} onUpgrade={vi.fn()} onHire={vi.fn()}
    onRecall={vi.fn()} onPromote={vi.fn()} onRelease={vi.fn()} />);
  expect(view.getByText(/Fictional family story/)).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: /Admit for/ }));
  expect(onCommit).toHaveBeenCalledTimes(1);
  expect(view.getByText(/Could not save/)).toBeVisible();
  expect(c.academy!.prospects).toHaveLength(0);
});
