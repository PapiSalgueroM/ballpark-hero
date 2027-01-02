import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import SoccerCareerSlots from '@/components/soccer-career/SoccerCareerSlots';
import {
  acceptOffer, applyTrainingResult, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs, formatWage,
  initCareer, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { inspectCareerSlot } from '@/lib/soccerCareerSlotPreview';
import { renameCareerSave, createCareerCopy } from '@/lib/soccerCareerCopies';
import { readSoccerCareerReceipt, setCareerFavorite, startCareerVisit, soccerCareerReceiptKey, recordSoccerCareerSavedAt } from '@/lib/soccerCareerSaveReceipt';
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

it('labels live play as interrupted without exposing a goal, score or choice, including before confirmation', async () => {
  const opening = seeded(1388345438, () => advanceProSeason(signed, clubs, true, false, false, true));
  const next = readPendingPlayedLeague(opening)!.nextOwn!;
  let current = advanceCareerPlayedLeague(opening, clubs, { kind: 'kickoff', fixture: next.id });
  const before = inspectCareerSlot(serializeSoccerCareerSave(current, 1))!;
  expect(before.fixture).toMatchObject({ interrupted: true, round: 1 });
  expect(before.last).toBeNull();
  for (let i = 0; i < 2; i++) {
    const stop = readPendingPlayedLeague(current)!.live!.stop;
    if (!stop) break;
    current = advanceCareerPlayedLeague(current, clubs, { kind: 'match-call', id: stop.id, choice: 'fast' });
  }
  expect(readPendingPlayedLeague(current)!.live!.stop).toBeNull();
  const raw = serializeSoccerCareerSave(current, 1);
  expect(inspectCareerSlot(raw)).toEqual(before);
  localStorage.setItem(slots[0].saveKey, raw);
  render(<MemoryRouter><SoccerCareerSlots slots={slots} backPath="/soccer-career" /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Career details for slot 1' }));
  expect(await screen.findByText('Match in progress', {}, { timeout: 15000 })).toBeVisible();
  expect(screen.queryByText('Last league match')).toBeNull();
  expect(localStorage.getItem(slots[0].saveKey)).toBe(raw);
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

it('keeps preferences across renaming and playing, never assigning a play time to a copy', async () => {
  const key = slots[1].saveKey;
  const raw = serializeSoccerCareerSave(offers, 1);
  localStorage.setItem(key, raw);
  expect(setCareerFavorite(localStorage, key, raw, true)).toBe('saved');
  expect(readSoccerCareerReceipt(localStorage, key, raw)).toEqual({ at: null, playedAt: null, favorite: true, visit: null });
  const signedRaw = serializeSoccerCareerSave(signed, 1);
  localStorage.setItem(key, signedRaw);
  const when = new Date('2026-12-04T18:00:00Z');
  recordSoccerCareerSavedAt(localStorage, key, signedRaw, when, {
    original: raw, played: { start: startCareerVisit(offers), career: signed },
  });
  expect(renameCareerSave(localStorage, key, signedRaw, 'Older story')).toBe('renamed');
  const renamed = localStorage.getItem(key)!;
  const active = readSoccerCareerReceipt(localStorage, key, renamed);
  expect(active).toMatchObject({ playedAt: when.toISOString(), favorite: true });
  expect(active.at).not.toBe(active.playedAt);
  expect(inspectCareerSlot(renamed, active.visit)?.changes).toContain('First contract → Playing career');
  expect(localStorage.getItem(soccerCareerReceiptKey(key))).not.toMatch(/Arsenal|Match Preparation Proof|Older story/);
  const copyKey = slots[0].saveKey;
  expect(createCareerCopy(localStorage, { kind: 'slot', key, slotKey: key, raw: renamed }, copyKey, 'Branch')).toBe('copied');
  const duplicate = localStorage.getItem(copyKey)!;
  expect(readSoccerCareerReceipt(localStorage, copyKey, duplicate)).toMatchObject({ playedAt: null, favorite: false, visit: null });
  render(<MemoryRouter><SoccerCareerSlots slots={slots} backPath="/soccer-career" /></MemoryRouter>);
  const sort = screen.getByRole('combobox', { name: 'Sort careers' });
  const first = () => screen.getAllByRole('link', { name: /Resume slot/ })[0].getAttribute('href');
  expect(first()).toBe(slots[1].path);
  expect(sort).toHaveValue('favorite');
  fireEvent.change(sort, { target: { value: 'recent' } });
  expect(first()).toBe(slots[0].path);
  fireEvent.change(sort, { target: { value: 'played' } });
  expect(first()).toBe(slots[1].path);
  fireEvent.click(screen.getByRole('button', { name: 'Career details for slot 2' }));
  await waitFor(() => expect(screen.getByText('First contract → Playing career')).toBeVisible(), { timeout: 15000 });
  const star = screen.getByRole('button', { name: 'Favorite slot 2' });
  expect(star).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(star);
  expect(star).toHaveAttribute('aria-pressed', 'false');
  expect(readSoccerCareerReceipt(localStorage, key, renamed)).toEqual({ ...active, favorite: false });
  expect(localStorage.getItem(key)).toBe(renamed);
  expect(localStorage.getItem(copyKey)).toBe(duplicate);
});

it('distinguishes pending training from current growth and uses goalkeeper skill names', () => {
  for (const [position, label] of [['ST', 'Pace'], ['GK', 'Sweeping Speed']] as const) {
    const player = { ...signed, position, trainingSeasonYear: undefined };
    const trained = applyTrainingResult(player, 'pace', 80);
    const start = startCareerVisit(player);
    const changes = inspectCareerSlot(serializeSoccerCareerSave(trained), { ...start.before, clubChanged: false })!.changes;
    expect(changes).toEqual(['Training completed', 'Next season · ' + label + ' +2']);
    const grew = { ...trained, pace: player.pace + 1, overall: player.overall - 1 };
    const next = inspectCareerSlot(serializeSoccerCareerSave(grew), { ...start.before, clubChanged: false })!.changes;
    expect(next).toContain(label + ' +1');
    expect(next).toContain('OVR ' + player.overall + ' → ' + grew.overall);
  }
});

it('cannot star an unseen replacement and does not damage a career when metadata writes are blocked', () => {
  const key = slots[0].saveKey;
  const first = serializeSoccerCareerSave(offers, 1);
  const replacement = serializeSoccerCareerSave(signed, 1);
  localStorage.setItem(key, first);
  render(<MemoryRouter><SoccerCareerSlots slots={slots} backPath="/soccer-career" /></MemoryRouter>);
  const star = screen.getByRole('button', { name: 'Favorite slot 1' });
  localStorage.setItem(key, replacement);
  fireEvent.click(star);
  expect(star).toHaveAttribute('aria-pressed', 'false');
  expect(localStorage.getItem(soccerCareerReceiptKey(key))).toBeNull();
  const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
  fireEvent.click(star);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not update favorites');
  expect(star).toHaveAttribute('aria-pressed', 'false');
  refused.mockRestore();
  fireEvent.click(star);
  expect(star).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(localStorage.getItem(key)).toBe(replacement);
  localStorage.setItem(key, first);
  fireEvent(window, new StorageEvent('storage', { key }));
  expect(star).toHaveAttribute('aria-pressed', 'false');
});
