import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import Board from '@/components/front-office/FrontOfficeBoard';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { initLeague, runPlayoffs } from '@/lib/frontOffice';
import { withGmBlock } from '@/lib/gmDesk';
import { movePicks, pickKey } from '@/lib/gmPicks';
import { NFL_DESK_KEYS, nflPicksOf, openNflDesk, syncNflPicks } from '@/lib/nflGmDesk';
import { nflDraftOrdersForSeason } from '@/lib/nflSevenRoundDraftEngine';
import { keyedRng } from '@/lib/keyedRng';
import { resolveNflOpeningPicks } from '@/lib/nflOpeningDraftRights';
import type { NflDraftRoom } from '@/lib/nflSevenRoundDraft';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'front-office-save-v1';
const raw = () => localStorage.getItem(key)!;
const pending = () => {
  const room = JSON.parse(raw()).league.fullDraftRoom as NflDraftRoom;
  return room.queue[room.results.length];
};

beforeAll(async () => { await loadNflCareerKit(); });
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

function mountRecap(noPicks = false) {
  const rng = keyedRng('modern draft board');
  vi.spyOn(Math, 'random').mockImplementation(rng);
  const league = initLeague(rng, { fullDraft: true });
  const myTeam = 'SEA';
  league.cap = 10000;
  league.week = 17;
  const postseason = runPlayoffs(league.teams, rng);
  league.champions.push({ season: league.season, team: postseason.champion });
  const order = nflDraftOrdersForSeason(league, postseason.rounds)!;
  expect(order[0]).toHaveLength(32);
  league.fullDraftOrder = order;
  const origin = order[0].find(club => club !== myTeam)!;
  const desk = openNflDesk(league, myTeam);
  const starting = nflPicksOf(desk, league);
  const ledger = noPicks
    ? movePicks(starting, starting.picks.filter(pick => pick.year === league.season && pick.holder === myTeam).map(pickKey), origin)
    : movePicks(starting, [`2026:1:${origin}`], myTeam);
  syncNflPicks(league, ledger);
  localStorage.setItem(key, JSON.stringify({ league, myTeam, phase: 'recap', draftClass: null, picksLeft: 0,
    postseason, gm: withGmBlock(desk, NFL_DESK_KEYS.picks, ledger) }));
  const owned = resolveNflOpeningPicks(ledger, league.season, order).picks.filter(pick => pick.holder === myTeam && pick.year === league.season).length;
  return { ...render(<Board />), origin, myTeam, owned };
}

it('drafts from the acquired overall slot, keeps the position filter, and reopens at the next held pick', async () => {
  const { unmount, origin, myTeam, owned } = mountRecap();
  fireEvent.click(await screen.findByRole('button', { name: 'Go to the draft' }));
  const position = await screen.findByRole('combobox', { name: 'Prospect position' });
  expect(pending().pick).toMatchObject({ orig: origin, holder: myTeam, round: 1 });
  expect(JSON.parse(raw()).picksLeft).toBe(owned);
  expect(screen.getByLabelText('Current draft pick')).toHaveTextContent(`#${pending().overall}`);
  const before = raw();
  const choice = JSON.parse(before).draftClass.find((prospect: { pos: string }) => prospect.pos === 'QB');
  fireEvent.change(position, { target: { value: 'QB' } });
  expect(raw()).toBe(before);
  fireEvent.click(screen.getByText(choice.name, { exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm draft' }));
  await waitFor(() => expect(JSON.parse(raw()).picksLeft).toBe(owned - 1));
  const after = raw();
  const state = JSON.parse(after);
  expect(screen.getByRole('combobox', { name: 'Prospect position' })).toHaveValue('QB');
  expect(state.league.fullDraftRoom.results).toContainEqual(expect.objectContaining({ key: `2026:1:${origin}`, prospectId: choice.id }));
  expect(state.league.teams[myTeam].players).toContainEqual(expect.objectContaining({ name: choice.name, rookieOptionEligible: true }));
  const next = pickKey(pending().pick);
  unmount();
  render(<Board />);
  await screen.findByRole('combobox', { name: 'Prospect position' });
  expect(raw()).toBe(after);
  expect(pickKey(pending().pick)).toBe(next);
});

it('refuses a stale draft action while the new tab keeps both its save and its pick', async () => {
  const { container } = mountRecap();
  fireEvent.click(await screen.findByRole('button', { name: 'Go to the draft' }));
  await screen.findByRole('combobox', { name: 'Prospect position' });
  const current = JSON.parse(raw());
  const newer = JSON.stringify({ ...current, marker: 'other tab' });
  const visible = container.querySelector<HTMLButtonElement>('button[data-draft-prospect]');
  expect(visible).not.toBeNull();
  fireEvent.click(visible!);
  localStorage.setItem(key, newer);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm draft' }));
  expect(await screen.findByRole('button', { name: 'Reload franchise' })).toBeVisible();
  expect(raw()).toBe(newer);
});

it('reopens a completed CPU draft before advancing a team with no owned picks', async () => {
  const { unmount, owned } = mountRecap(true);
  expect(owned).toBe(0);
  fireEvent.click(await screen.findByRole('button', { name: 'Go to the draft' }));
  const run = () => screen.findByRole('button', { name: 'Run the league draft and offseason' });
  await run();
  const before = raw();
  const room = JSON.parse(before).league.fullDraftRoom as NflDraftRoom;
  expect(room.results).toHaveLength(224);
  unmount();
  render(<Board />);
  fireEvent.click(await run());
  await waitFor(() => expect(JSON.parse(raw()).league.season).toBe(room.season + 1));
  expect(JSON.parse(raw()).league.lastFullDraft).toEqual(room);
});
