import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import SoccerCareerSlots from '@/components/soccer-career/SoccerCareerSlots';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs, formatWage,
  initCareer, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { inspectCareerSlot } from '@/lib/soccerCareerSlotPreview';
import { recordSoccerCareerSavedAt } from '@/lib/soccerCareerSaveReceipt';
import { serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { PLAYED_PREMIER_BOOK_V1 } from '@/lib/soccerCareerPlayedLeagueBook';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';
import { buildSoccerOfferReview } from '@/lib/soccerOfferReview';

function seeded<T>(seed: number, run: () => T): T {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return run(); } finally { random.mockRestore(); clock.mockRestore(); }
}

let offers: CareerState;
let signed: CareerState;
const slots = [1, 2, 3].map(number => ({
  path: '/soccer-career' + (number === 1 ? '' : '?slot=' + number),
  saveKey: 'soccerCareerSave' + (number === 1 ? '' : '-slot-' + number),
}));
beforeAll(() => {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => initCareer('Match Preparation Proof', 'England', 'CM', '2020s', stats,
    76, 2026, clubs, null, 88, null, null, 'Arsenal'));
  offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  signed = seeded(12310, () => acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === 'Arsenal')!));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('reads only the next dated fixture from an unplayed league without drawing a result', () => {
  const career = seeded(1388345438, () => advanceProSeason({
    ...signed, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION, playedLeagueBook: PLAYED_PREMIER_BOOK_V1,
  }, clubs, true, false, false, true));
  const view = readPendingPlayedLeague(career)!;
  const next = view.nextOwn!;
  expect(next.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const raw = serializeSoccerCareerSave(career, 1);
  const random = vi.spyOn(Math, 'random');
  const preview = inspectCareerSlot(raw)!;
  expect(random).not.toHaveBeenCalled();
  expect(preview.fixture).toEqual({
    opponent: next.home === view.club ? next.away : next.home,
    venue: next.home === view.club ? 'Home' : 'Away',
    date: next.date, round: next.round, year: view.year, interrupted: false,
  });
  expect(preview.last).toBeNull();
  expect(serializeSoccerCareerSave(career, 1)).toBe(raw);
});

it('shows the completed score and never invents a date for an undated older match', () => {
  const opening = seeded(1388345438, () => advanceProSeason(signed, clubs, true, false, false, true));
  let career = advanceCareerPlayedLeague(opening, clubs, { kind: 'round' });
  let view = readPendingPlayedLeague(career)!;
  if (view.pending) {
    career = advanceCareerPlayedLeague(career, clubs, { kind: 'goal', id: view.pending.id, choice: 'centre' });
    view = readPendingPlayedLeague(career)!;
  }
  expect(view.roundsPlayed).toBe(1);
  const last = view.rounds[0].matches.find(m => m.home === view.club || m.away === view.club)!;
  const details = inspectCareerSlot(serializeSoccerCareerSave(career))!;
  expect(details.last).toBe(`${last.home} ${last.homeGoals}–${last.awayGoals} ${last.away}`);
  expect(details.fixture?.date).toBeUndefined();
  expect(details.fixture?.round).toBe(2);
});

it('shows only valid terms for a broken window and no stale offers outside a decision', () => {
  const offer = offers.pendingOffers[0];
  const salary = formatWage(buildSoccerOfferReview(signed, offer).signedWage);
  const raw = serializeSoccerCareerSave({ ...signed, phase: 'transfer_window', transferSituation: {
    type: 'bidding_war', offerA: offer, offerB: null,
  } } as unknown as CareerState);
  const partial = inspectCareerSlot(raw)!;
  expect(partial.incomplete).toBe(true);
  expect(partial.terms).toHaveLength(1);
  expect(partial.terms[0]).toContain(offer.club.name);
  expect(partial.terms[0]).toContain(salary);
  expect(inspectCareerSlot(serializeSoccerCareerSave({ ...signed, pendingOffers: [offer] }))?.terms).toEqual([]);
  expect(inspectCareerSlot('broken')).toBeNull();
});

it('orders verified receipts, keeps slot identities and previews offers without changing storage', async () => {
  const first = serializeSoccerCareerSave(signed);
  const third = serializeSoccerCareerSave(offers);
  localStorage.setItem(slots[0].saveKey, first);
  localStorage.setItem(slots[1].saveKey, first);
  localStorage.setItem(slots[2].saveKey, third);
  recordSoccerCareerSavedAt(localStorage, slots[0].saveKey, first, new Date('2026-11-01'));
  recordSoccerCareerSavedAt(localStorage, slots[2].saveKey, third, new Date('2026-12-01'));
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const remove = vi.spyOn(Storage.prototype, 'removeItem');
  render(<MemoryRouter><SoccerCareerSlots slots={slots} backPath="/soccer-career" /></MemoryRouter>);
  const order = () => screen.getAllByRole('link', { name: /Resume slot/ }).map(e => e.getAttribute('href'));
  const sort = screen.getByRole('combobox', { name: 'Sort careers' });
  expect(order()).toEqual(slots.map(s => s.path));
  fireEvent.change(sort, { target: { value: 'recent' } });
  expect(order()).toEqual([slots[2].path, slots[0].path, slots[1].path]);
  const button = screen.getByRole('button', { name: 'Career details for slot 3' });
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByText('Pending offers (' + offers.pendingOffers.length + ')')).toBeVisible(), { timeout: 15000 });
  expect(screen.getByText(/Save data · .*UTF-8/)).toBeVisible();
  fireEvent.change(sort, { target: { value: 'slot' } });
  expect(order()).toEqual(slots.map(s => s.path));
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(write).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  write.mockRestore();
  localStorage.setItem(slots[2].saveKey, first);
  fireEvent(window, new StorageEvent('storage', { key: slots[2].saveKey }));
  expect(screen.queryByText(/Pending offers/)).toBeNull();
  await waitFor(() => expect(screen.getByText(/CM · .* OVR/)).toBeVisible(), { timeout: 15000 });
});
