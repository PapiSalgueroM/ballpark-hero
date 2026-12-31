import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useClubManager, type ClubManagerGame } from '@/hooks/useClubManager';
import { loadCareer, SAVE_KEY, startCareer } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { SLOTS_INDEX_KEY } from '@/lib/clubManagerSlots';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));

let api: ClubManagerGame;
function Manager() {
  api = useClubManager();
  return null;
}

async function open() {
  const c = startCareer('Brentford');
  const keeper = c.squad.find(p => p.position === 'GK' && !p.onLoan)!;
  const bid = { playerId: keeper.id, playerName: keeper.name, club: 'Arsenal', offer: 12, status: 'open' as const };
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...c, incomingBids: [bid] }));
  render(<Manager />);
  await waitFor(() => expect(api.phase).toBe('resume'));
  act(() => api.resume());
  await waitFor(() => expect(api.phase).toBe('hub'));
  expect(api.career!.incomingBids).toEqual([bid]);
  return keeper.id;
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('deadline-bids'));
  vi.spyOn(Date, 'now').mockReturnValue(1791360000000);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it.each(['accept', 'reject'])('refuses a stale %s after the same buyer improves an offer', async action => {
  const id = await open();
  const old = action === 'accept' ? api.acceptIncomingBid : api.rejectIncomingBid;
  vi.mocked(Math.random).mockReturnValueOnce(0.2);
  act(() => api.rejectIncomingBid(id));
  const improved = api.career!;
  expect(improved.incomingBids![0]).toMatchObject({ status: 'improved', offer: 13.8 });
  const before = localStorage.getItem(SAVE_KEY);
  act(() => old(id));
  expect(api.career === improved).toBe(true);
  expect(localStorage.getItem(SAVE_KEY) === before).toBe(true);
  expect(api.deskNote).toMatch(/changed/i);
  act(() => api.acceptIncomingBid(id));
  const saved = loadCareer(localStorage.getItem(SAVE_KEY)!)!;
  expect(saved.squad.some(p => p.id === id)).toBe(false);
  expect(saved.budget).toBe(Math.round((improved.budget + 13.8) * 10) / 10);
  expect(saved.incomingBids).toEqual([]);
  expect(api.deskNote).toBeNull();
});

it.each(['accept', 'reject'])('leaves both the squad and bid intact if %s cannot be saved', async action => {
  const id = await open();
  const current = api.career;
  const raw = localStorage.getItem(SAVE_KEY);
  const setter = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  try {
    act(() => action === 'accept' ? api.acceptIncomingBid(id) : api.rejectIncomingBid(id));
    expect(api.saveFailed).toBe(true);
    expect(api.career === current).toBe(true);
    expect(localStorage.getItem(SAVE_KEY) === raw).toBe(true);
  } finally { setter.mockRestore(); }
  act(() => api.acceptIncomingBid(id));
  expect(api.saveFailed).toBe(false);
  expect(api.career!.incomingBids).toEqual([]);
});

it('refuses an offer from a tab that no longer holds the active slot', async () => {
  const id = await open();
  const current = api.career;
  const raw = localStorage.getItem(SAVE_KEY);
  localStorage.setItem(SLOTS_INDEX_KEY, JSON.stringify({ active: 2 }));
  act(() => api.acceptIncomingBid(id));
  act(() => api.rejectIncomingBid(id));
  expect(api.career === current).toBe(true);
  expect(localStorage.getItem(SAVE_KEY) === raw).toBe(true);
});
