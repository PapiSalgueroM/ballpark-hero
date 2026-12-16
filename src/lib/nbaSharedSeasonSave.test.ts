import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, previewNbaSharedDraft, resolveNbaSharedTrade, setNbaSharedRotation, startNextNbaSharedSeason, tradeNbaSharedPlayers, trainNbaSharedAthlete, type NbaSharedResult, type NbaSharedSeason, type NbaSharedSeasonRecord } from './nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason, NbaSharedSeasonConflict } from './nbaSharedSeasonSave';
import { NBA_ROSTER_MAX, nbaCapRoom, nbaCapUsed, nbaMinContract, nbaSign, nbaTrade } from './nbaFrontOffice';
import { nbaSharedCapRoomOffers, nbaSharedMinimumAgents, signNbaSharedCapRoom, signNbaSharedMinimum } from './nbaSharedSigning';
import { advanceNbaSharedDateBatch, advanceNbaSharedSeasonWithEvents } from './nbaSharedSeasonEvents';
import { nbaSharedAthleteProfile } from './simulationAthleteProfile';
import { rehabNbaSharedAthlete } from './nbaSharedRehab';
import { cancelNbaSharedDateAdvance, nbaSharedPostseasonStageWindow, nbaSharedRoundWindows, planNbaSharedDateAdvance } from './nbaSharedCalendar';
import { NBA_SHARED_POSTSEASON_STAGES } from './nbaSharedPostseason';
import { nbaSharedRequestedSlot } from './nbaSharedSeasonSlots';
import { delegateNbaSharedDraft } from './nbaSharedDraft';
import { rollNbaSharedSeasonWithReceipt } from './nbaSharedSeasonRollover';
import { setNbaSharedRotationWithReceipt } from './nbaSharedRotationHistory';

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 } as const;
const unreadable = 'This shared season could not be read. Its saved data is still on this device.';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));

function storedWorld(initial: unknown, siblings: Record<string, unknown> = {}) {
  const worlds = new Map(Object.entries(structuredClone({ active: initial, ...siblings })));
  let refusal = false;
  const put = vi.fn();
  const get = vi.fn();
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request = {
        onsuccess: () => {},
        result: {
          close: () => {},
          transaction: () => {
            let aborted = false;
            let updated: { key: string; value: unknown } | undefined;
            const transaction = {
              oncomplete: () => {},
              onabort: () => {},
              abort: () => { aborted = true; },
              objectStore: () => ({
                get: (key: string) => {
                  get(key);
                  const read = { result: structuredClone(worlds.get(key)), onsuccess: () => {} };
                  queueMicrotask(() => {
                    read.onsuccess();
                    if (aborted) transaction.onabort();
                    else {
                      if (updated) worlds.set(updated.key, updated.value);
                      transaction.oncomplete();
                    }
                  });
                  return read;
                },
                put: (next: unknown, key: string) => {
                  put(next, key);
                  if (refusal) throw new DOMException('Storage quota exhausted', 'QuotaExceededError');
                  updated = { key, value: structuredClone(next) };
                },
              }),
            };
            return transaction;
          },
        },
      };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  });
  return { bytes: (key = 'active') => JSON.stringify(worlds.get(key)), get, put, refuse: (blocked: boolean) => { refusal = blocked; } };
}

function playStage(world: NbaSharedSeason, postseasonStage: number, role: 'career' | 'front-office' = 'front-office') {
  return advanceNbaSharedSeasonWithEvents(world, {
    worldId: world.id, season: world.league.season, round: world.league.round, role, action: 'play-postseason-stage', postseasonStage,
  });
}

it('commits each shared postseason round once, including after a failed write and reopening from the other seat', async () => {
  const ready = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, stagedPostseason: true }), NBA_SHARED_ROUNDS);
  const { stagedPostseason: _missingPolicy, ...misclassified } = ready;
  const invalid = storedWorld(misclassified);
  const invalidBytes = invalid.bytes();
  await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
  expect(invalid.bytes()).toBe(invalidBytes);
  expect(invalid.put).not.toHaveBeenCalled();

  const storage = storedWorld(ready);
  const held = storage.bytes();
  const expected = playStage(ready, 1);
  expect(expected).toMatchObject({ phase: 'postseason', champion: null, stagedPostseason: { v: 1, stages: [{ stage: 1, role: 'front-office' }] } });
  expect(expected.postseason).toHaveLength(6);
  expect(expected.results.slice(ready.results.length).map(game => game.id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  storage.refuse(true);
  await expect(commitNbaSharedSeason(ready, world => world && playStage(world, 1))).rejects.toThrow();
  expect(storage.bytes()).toBe(held);
  expect(storage.put.mock.calls[0][0]).toEqual({ ...expected, revision: 1 });
  storage.refuse(false);

  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  const playIn = await office.findByRole('button', { name: 'Play next postseason round' });
  expect(office.getByText('2027-04-13', { exact: true })).toBeInTheDocument();
  expect(office.getByText('2027-04-16', { exact: true })).toBeInTheDocument();
  fireEvent.click(playIn);
  await office.findByText('Postseason · First round next');
  expect(office.queryByRole('button', { name: 'Start next season' })).toBeNull();
  expect(storage.put.mock.calls[1][0]).toEqual(storage.put.mock.calls[0][0]);
  const first = (await loadNbaSharedSeason())!;
  await expect(commitNbaSharedSeason(ready, world => world && playStage(world, 1))).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  await expect(commitNbaSharedSeason(first, world => world && playStage(world, 1))).resolves.toEqual(first);
  expect(storage.put).toHaveBeenCalledTimes(2);
  office.unmount();

  const rotated = (await commitNbaSharedSeason(first, world => world && setNbaSharedRotationWithReceipt(world, {
    worldId: first.id, season: first.league.season, round: first.league.round, role: 'front-office', slot: 0, playerId: first.athleteId,
  })))!;
  expect(rotated.rotationEvents).toHaveLength(1);
  expect(rotated.results).toEqual(first.results);
  expect(rotated.stagedPostseason).toEqual(first.stagedPostseason);
  const career = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  const saved = storage.bytes();
  await career.findByText('Postseason · First round next');
  expect(storage.bytes()).toBe(saved);
  fireEvent.click(career.getByRole('button', { name: 'Play next postseason round' }));
  await career.findByText('Postseason · Conference semifinals next');
  const second = (await loadNbaSharedSeason())!;
  expect(second.stagedPostseason?.stages).toEqual([{ stage: 1, role: 'front-office' }, { stage: 2, role: 'career' }]);
  expect(second.postseason).toHaveLength(14);
  expect(second.results.slice(0, first.results.length)).toEqual(first.results);
  expect(second.games.slice(0, first.games.length)).toEqual(first.games);
  career.unmount();

  let current = second;
  for (const stage of [3, 4, 5]) {
    const candidate = playStage(current, stage);
    expect(candidate).not.toBe(current);
    current = (await commitNbaSharedSeason(current, world => world && playStage(world, stage)))!;
    expect(current).toEqual({ ...candidate, revision: candidate.revision + 1 });
  }
  expect(current.phase).toBe('complete');
  expect(current.postseason).toHaveLength(21);
  expect(current.champion).toBe(current.postseason.at(-1)?.winner);
  expect(current.league.champions).toEqual([{ season: current.league.season, team: current.champion }]);
  expect(current.stagedPostseason?.stages).toHaveLength(NBA_SHARED_POSTSEASON_STAGES.length);
  expect(current.matchEvents?.every(event => event.source.action === 'play-postseason-stage' && event.timestamp.round === 42) ?? true).toBe(true);
  const next = (await commitNbaSharedSeason(current, world => world && startNextNbaSharedSeason(world)))!;
  expect(next.seasonArchive?.[0].stagedPostseason).toEqual(current.stagedPostseason);
  expect(next.seasonArchive?.[0].results).toEqual(current.results);
  expect(next.seasonArchive?.[0].rotationEvents).toEqual(rotated.rotationEvents);
  expect(next.stagedPostseason).toEqual({ v: 1, stages: [] });
  expect(nbaSharedPostseasonStageWindow(next.calendar, 1)).toEqual({ start: '2028-04-13', end: '2028-04-16' });
  expect(nbaSharedPostseasonStageWindow(ready.calendar, 1)).toEqual({ start: '2027-04-13', end: '2027-04-16' });
  expect(nbaSharedPostseasonStageWindow(createNbaSharedSeason(options).calendar, 1)).toBeUndefined();
  expect(nbaSharedPostseasonStageWindow(next.calendar, 5)?.end).toBe('2028-06-25');
  expect(await loadNbaSharedSeason()).toEqual(next);
}, 20_000);



it('uses Cleveland cap room for the genuine three-year opening deal and keeps its terms through rollover', async () => {
  const base = createNbaSharedSeason({ ...options, team: 'CLE', slot: 2, stagedPostseason: true });
  const finish = (opening: NbaSharedSeason) => [1, 2, 3, 4, 5].reduce(
    (world, stage) => playStage(world, stage), advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS),
  );
  const completed = finish(base);
  const sibling = createNbaSharedSeason(options);
  const storage = storedWorld(sibling, { 'slot-2': completed });
  const heldSibling = storage.bytes();
  const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await office.findByRole('button', { name: 'Start next season' }));
  await office.findByText('2027 season');
  const opening = (await loadNbaSharedSeason(2))!;
  const before = storage.bytes('slot-2');
  const marketRow = opening.league.freeAgents.find(player => player.id === 'LAC-8')!;
  expect(marketRow).toMatchObject({ name: 'Marquis Jarreau', age: 27, years: 1, salary: 27.3 });
  expect(nbaCapUsed(opening.league.teams.CLE)).toBe(119.9);
  expect(nbaCapRoom(opening.league.teams.CLE, opening.league.cap)).toBe(57.1);
  expect(nbaSharedCapRoomOffers(opening)).toContainEqual({ player: marketRow, years: 3, capRoomBefore: 57.1 });

  const command = { worldId: opening.id, season: 2027, round: 1, role: 'front-office', playerId: marketRow.id } as const;
  const expected = signNbaSharedCapRoom(opening, command);
  expect(expected).not.toBe(opening);
  expect(signNbaSharedCapRoom(opening, { ...command, role: 'career' })).toBe(opening);
  expect(signNbaSharedCapRoom(opening, { ...command, season: 2026 })).toBe(opening);
  const late = advanceNbaSharedSeason(opening);
  expect(signNbaSharedCapRoom(late, { ...command, round: 2 })).toBe(late);
  const taxHeld = structuredClone(opening);
  taxHeld.league.teams.CLE.taxDue = 40;
  expect(signNbaSharedCapRoom(taxHeld, command)).toBe(taxHeld);
  expect(signNbaSharedMinimum(opening, marketRow.id)).toBe(opening);

  const forged = structuredClone(expected);
  const forgedReceipt = forged.openingSigning;
  if (!forgedReceipt || !('capRoomBefore' in forgedReceipt)) throw new Error('Missing cap-room fixture');
  forgedReceipt.capRoomBefore = 56.1;
  await expect(commitNbaSharedSeason(opening, () => forged, 2)).rejects.toThrow('signing must match the opening roster');
  expect(storage.bytes('slot-2')).toBe(before);
  expect(storage.put).toHaveBeenCalledTimes(1);

  fireEvent.click(office.getByRole('button', { name: 'Free agents' }));
  fireEvent.change(office.getByLabelText('Free agent'), { target: { value: marketRow.id } });
  expect(office.getByRole('button', { name: 'Sign for one year' })).toBeDisabled();
  expect(office.getByText('3 years at $27.3M per year · Cap room after signing $29.8M')).toBeVisible();
  const approve = office.getByRole('button', { name: 'Sign for 3 years' });
  storage.refuse(true);
  fireEvent.click(approve);
  expect(await office.findByRole('alert')).toHaveTextContent('The change could not be saved');
  expect(storage.bytes('slot-2')).toBe(before);
  expect(storage.bytes()).toBe(heldSibling);
  expect(storage.put.mock.calls[1][0]).toEqual({ ...expected, revision: opening.revision + 1 });
  storage.refuse(false);
  fireEvent.click(approve);
  expect(await office.findByText('Signed Marquis Jarreau · C · 3 years · $27.3M per year')).toBeVisible();
  expect(storage.put.mock.calls[2][0]).toEqual(storage.put.mock.calls[1][0]);
  const signed = (await loadNbaSharedSeason(2))!;
  const signedBytes = storage.bytes('slot-2');
  expect(nbaCapUsed(signed.league.teams.CLE)).toBe(147.2);
  expect(nbaCapRoom(signed.league.teams.CLE, signed.league.cap)).toBe(29.8);
  expect(signed.league.freeAgents.some(player => player.id === marketRow.id)).toBe(false);
  expect(signed.league.teams.CLE.players.find(player => player.id === marketRow.id)).toEqual({ ...marketRow, years: 3 });
  expect(signed.seasonArchive).toEqual(opening.seasonArchive);
  expect(signNbaSharedCapRoom(signed, command)).toBe(signed);
  await expect(commitNbaSharedSeason(opening, world => world && signNbaSharedCapRoom(world, command), 2))
    .rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  office.unmount();

  const player = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  expect(await player.findByText('Signed Marquis Jarreau · C · 3 years · $27.3M per year')).toBeVisible();
  expect(player.queryByRole('button', { name: 'Free agents' })).toBeNull();
  expect(player.queryByRole('button', { name: 'Sign for 3 years' })).toBeNull();
  expect(storage.bytes('slot-2')).toBe(signedBytes);
  expect(storage.put).toHaveBeenCalledTimes(3);
  player.unmount();

  const tradeStorage = storedWorld(sibling, { 'slot-2': signed });
  const trader = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await trader.findByRole('button', { name: 'Trades' }));
  fireEvent.change(trader.getByLabelText('Trade partner'), { target: { value: 'ATL' } });
  fireEvent.change(trader.getByLabelText('Offer player'), { target: { value: marketRow.id } });
  fireEvent.change(trader.getByLabelText('Request player'), { target: { value: 'ATL-3' } });
  fireEvent.click(trader.getByRole('button', { name: 'Offer trade' }));
  await trader.findByText(/^Trade complete/);
  const traded = (await loadNbaSharedSeason(2))!;
  expect(traded.league.teams.ATL.players.find(row => row.id === marketRow.id)).toMatchObject({ years: 3, salary: 27.3 });
  expect(traded.openingSigning).toEqual(signed.openingSigning);
  expect(tradeStorage.bytes()).toBe(heldSibling);
  expect(tradeStorage.put).toHaveBeenCalledTimes(1);
  trader.unmount();

  const shortened = structuredClone(signed);
  shortened.league.teams.CLE.players.find(row => row.id === marketRow.id)!.years = 1;
  const damaged = storedWorld(sibling, { 'slot-2': shortened });
  const damagedBytes = damaged.bytes('slot-2');
  await expect(loadNbaSharedSeason(2)).rejects.toThrow(unreadable);
  expect(damaged.bytes('slot-2')).toBe(damagedBytes);
  expect(damaged.put).not.toHaveBeenCalled();

  const done = finish(signed);
  const following = storedWorld(sibling, { 'slot-2': done });
  const manager = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await manager.findByRole('button', { name: 'Start next season' }));
  await manager.findByText('2028 season');
  const rolled = (await loadNbaSharedSeason(2))!;
  expect(rolled.league.teams.CLE.players.find(row => row.id === 'LAC-8')).toMatchObject({ age: 28, salary: 27.3, years: 2 });
  expect(rolled.openingSigning).toBeUndefined();
  expect(rolled.seasonArchive?.at(-1)?.openingSigning).toEqual(signed.openingSigning);
  expect(rolled.seasonArchive?.at(-1)?.results).toEqual(done.results);
  const rolledBytes = following.bytes('slot-2');
  manager.unmount();

  const archive = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  fireEvent.click(await archive.findByRole('button', { name: 'Season archive' }));
  expect(archive.getByRole('combobox', { name: 'Archived season' })).toHaveValue('2027');
  expect(archive.getByText('Signed Marquis Jarreau · C · 3 years · $27.3M per year')).toBeVisible();
  expect(following.bytes('slot-2')).toBe(rolledBytes);
  expect(following.bytes()).toBe(heldSibling);
  expect(following.put).toHaveBeenCalledTimes(1);
}, 20_000);

it('saves the actual opening payroll once, reopens it in both roles and keeps it distinct from a later signing', async () => {
  const opening = createNbaSharedSeason({ ...options, team: 'MIN', slot: 2, stagedPostseason: true });
  let completed = advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS);
  for (const stage of [1, 2, 3, 4, 5]) completed = playStage(completed, stage);
  expect(completed.league.teams.MIN.taxHistory?.at(-1)).toMatchObject({
    season: 2026, payroll: 393.4, line: 337.3, bill: 189.9,
  });
  const identity = { worldId: opening.id, season: 2026, round: 42, role: 'career' } as const;
  const snapshot = { cap: 177, payroll: 367.8, deadMoney: 0, taxHeld: 189.9, capRoom: -380.7 };
  const expected = rollNbaSharedSeasonWithReceipt(completed, { ...identity, choice: 'ordinary', includeOpeningPayroll: true });
  expect(expected.seasonArchive?.[0].seasonAdvance?.payload.openingPayroll).toEqual(snapshot);
  const staff = rollNbaSharedSeasonWithReceipt(completed, { ...identity, choice: 'staff-draft', includeOpeningPayroll: true });
  expect(staff.seasonArchive?.[0].seasonAdvance?.payload.openingPayroll).toEqual({ ...snapshot, payroll: 368.9, capRoom: -381.8 });
  expect(staff.seasonArchive?.[0].draft?.picks.filter(pick => pick.team === 'MIN').map(pick => pick.playerId))
    .toEqual(['shared-2027-prospect-32', 'shared-2027-prospect-74']);

  const sibling = createNbaSharedSeason(options);
  const storage = storedWorld(sibling, { 'slot-2': completed });
  const held = storage.bytes('slot-2');
  const heldSibling = storage.bytes();
  const forged = structuredClone(expected);
  Object.assign(forged.seasonArchive![0].seasonAdvance!.payload.openingPayroll!, { payroll: 368.8, capRoom: -381.7 });
  await expect(commitNbaSharedSeason(completed, () => forged, 2)).rejects.toThrow('must be archived before advancing');
  expect(storage.put).not.toHaveBeenCalled();
  expect(storage.bytes('slot-2')).toBe(held);

  const career = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  const rollover = await career.findByRole('button', { name: 'Start next season' });
  storage.refuse(true);
  fireEvent.click(rollover);
  expect(await career.findByRole('alert')).toHaveTextContent('The change could not be saved');
  expect(storage.bytes('slot-2')).toBe(held);
  expect(storage.bytes()).toBe(heldSibling);
  expect(storage.put.mock.calls[0][0]).toEqual({ ...expected, revision: 1 });
  storage.refuse(false);
  fireEvent.click(rollover);
  await career.findByText('2027 season');
  expect(storage.put.mock.calls[1][0]).toEqual(storage.put.mock.calls[0][0]);
  const saved = (await loadNbaSharedSeason(2))!;
  const savedBytes = storage.bytes('slot-2');

  fireEvent.click(career.getByRole('button', { name: 'Payroll' }));
  const accepted = career.getByRole('region', { name: 'Accepted opening payroll' });
  expect(accepted).toHaveTextContent('2026 closing payroll $393.4M · Assessed luxury tax $189.9M');
  expect(accepted).toHaveTextContent('$367.8M');
  expect(accepted).toHaveTextContent('-$380.7M');
  expect(career.getByRole('region', { name: 'Current payroll' })).toHaveTextContent('Projected luxury tax');
  expect(storage.bytes('slot-2')).toBe(savedBytes);
  career.unmount();

  const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await office.findByRole('button', { name: 'Free agents' }));
  fireEvent.change(office.getByLabelText('Free agent'), { target: { value: 'LAL-11' } });
  fireEvent.click(office.getByRole('button', { name: 'Sign for one year' }));
  await office.findByText(/^Signed /);
  const signed = (await loadNbaSharedSeason(2))!;
  expect(signed.openingSigning).toMatchObject({ playerId: 'LAL-11', salary: 2.1 });
  expect(signed.seasonArchive?.[0].seasonAdvance).toEqual(saved.seasonArchive?.[0].seasonAdvance);
  const signedBytes = storage.bytes('slot-2');

  fireEvent.click(office.getByRole('button', { name: 'Back to season' }));
  fireEvent.click(office.getByRole('button', { name: 'Payroll' }));
  expect(office.getByRole('region', { name: 'Current payroll' })).toHaveTextContent('$369.9M');
  expect(office.getByRole('region', { name: 'Accepted opening payroll' })).toHaveTextContent('$367.8M');
  fireEvent.click(office.getByRole('button', { name: 'Back to season' }));
  fireEvent.click(office.getByRole('button', { name: 'Season archive' }));
  expect(office.getByRole('region', { name: 'Accepted opening payroll' })).toHaveTextContent('-$380.7M');
  expect(storage.bytes('slot-2')).toBe(signedBytes);
  expect(storage.bytes()).toBe(heldSibling);
  expect(storage.put).toHaveBeenCalledTimes(3);
  office.unmount();

  const damaged = structuredClone(signed);
  Object.assign(damaged.seasonArchive![0].seasonAdvance!.payload.openingPayroll!, { taxHeld: 0, capRoom: -190.8 });
  const corrupt = storedWorld(sibling, { 'slot-2': damaged });
  const damagedBytes = corrupt.bytes('slot-2');
  await expect(loadNbaSharedSeason(2)).rejects.toThrow(unreadable);
  expect(corrupt.bytes('slot-2')).toBe(damagedBytes);
  expect(corrupt.put).not.toHaveBeenCalled();

  const earlier = rollNbaSharedSeasonWithReceipt(completed, { ...identity, choice: 'ordinary' });
  expect(earlier.seasonArchive?.[0].seasonAdvance?.payload).toEqual({
    choice: 'ordinary', nextSeason: 2027, nextOpening: '2027-10-20',
  });
  const earlierStorage = storedWorld(sibling, { 'slot-2': earlier });
  const earlierBytes = earlierStorage.bytes('slot-2');
  const old = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  fireEvent.click(await old.findByRole('button', { name: 'Season archive' }));
  expect(old.getByText(/^Simulated opening/)).toHaveTextContent('2027-10-20 · Ordinary rollover');
  expect(old.queryByRole('region', { name: 'Accepted opening payroll' })).toBeNull();
  expect(earlierStorage.bytes('slot-2')).toBe(earlierBytes);
  expect(earlierStorage.put).not.toHaveBeenCalled();
}, 20_000);

it('rejects uncommanded postseason health changes and wrong bracket progression without writing the saved round', async () => {
  const ready = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, stagedPostseason: true }), NBA_SHARED_ROUNDS);
  const opening = playStage(ready, 1);
  const storage = storedWorld(opening);
  const held = storage.bytes();
  await expect(commitNbaSharedSeason(opening, world => {
    const next = structuredClone(world!);
    next.league.teams.BOS.players[0].out += 1;
    return next;
  })).rejects.toThrow('The postseason stage must match');
  expect(storage.bytes()).toBe(held);
  expect(storage.put).not.toHaveBeenCalled();
  const next = playStage(opening, 2);
  const damaged = structuredClone(next);
  damaged.postseason[6].home = damaged.postseason[0].home;
  expect(damaged.postseason[6].home).not.toBe(next.postseason[6].home);
  const corrupt = storedWorld(damaged);
  const bytes = corrupt.bytes();
  await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
  expect(corrupt.bytes()).toBe(bytes);
  expect(corrupt.put).not.toHaveBeenCalled();
});

it.each(['career', 'front-office'] as const)('holds the saved world and closes stale controls when the %s view refocuses on invalid data', async role => {
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const opening = createNbaSharedSeason(options);
  const initial = storedWorld(opening);
  const view = render(createElement(MemoryRouter, null, createElement(Board, { role })));
  await view.findByRole('button', { name: 'Play next round' });
  expect(initial.put).not.toHaveBeenCalled();

  const played = advanceNbaSharedSeason(opening);
  const damaged = storedWorld({ ...played, results: played.results.slice(1) });
  const held = damaged.bytes();
  expect(held).not.toBe(initial.bytes());
  fireEvent.focus(window);
  expect(await view.findByRole('alert')).toHaveTextContent('The shared season could not be opened. Its saved data is still on this device.');
  expect(view.queryByRole('button', { name: 'Play next round' })).toBeNull();
  expect(view.queryByRole('button', { name: 'Start shared season' })).toBeNull();
  expect(damaged.put).not.toHaveBeenCalled();
  expect(damaged.bytes()).toBe(held);

  const usable = storedWorld(played);
  fireEvent.focus(window);
  await view.findByText(/^Round 2 of 41/);
  expect(view.queryByRole('alert')).toBeNull();
  expect(usable.put).not.toHaveBeenCalled();
  expect(usable.bytes()).toBe(JSON.stringify(played));
});

it('reopens the saved regular-season starts for each archived edition in both roles', async () => {
  const opening = createNbaSharedSeason(options);
  const started = advanceNbaSharedSeason(setNbaSharedRotation(opening, 0, opening.athleteId));
  const regular = advanceNbaSharedSeason(setNbaSharedRotation(started, 5, started.athleteId), NBA_SHARED_ROUNDS);
  const firstComplete = advanceNbaSharedSeason(setNbaSharedRotation(regular, 0, regular.athleteId));
  const secondOpen = startNextNbaSharedSeason(firstComplete);
  const secondComplete = advanceNbaSharedSeason(advanceNbaSharedSeason(secondOpen, NBA_SHARED_ROUNDS));
  const active = startNextNbaSharedSeason(secondComplete);
  const [first, second] = active.seasonArchive!;
  const appearances = (record: NbaSharedSeasonRecord, stage: 'regular' | 'postseason') => record.games
    .filter(game => game.stage === stage).flatMap(({ box }) => [...box.home.men, ...box.away.men].filter(player => player.id === record.athleteId));
  const firstApps = appearances(first, 'regular'), secondApps = appearances(second, 'regular');
  const firstStarts = firstApps.filter(player => player.starter).length;
  const secondStarts = secondApps.filter(player => player.starter).length;
  expect(firstStarts).toBeGreaterThan(0);
  expect(firstStarts).toBeLessThan(firstApps.length);
  expect(secondStarts).toBeGreaterThan(firstStarts);
  expect(appearances(first, 'postseason').some(player => player.starter)).toBe(true);

  const storage = storedWorld(active);
  const bytes = storage.bytes();
  const stat = (line: HTMLElement, label: string) => within(line).getByText(label, { selector: 'dt' }).nextElementSibling;
  for (const role of ['my-career', 'front-office']) {
    const view = await linkedRoutes(`/nba-${role}?season=shared`);
    fireEvent.click(await view.findByRole('button', { name: /Season archive/ }));
    const archive = view.getByRole('combobox', { name: 'Archived season' });
    const line = () => view.getByRole('region', { name: 'Player season line' });
    expect(archive).toHaveValue(String(second.league.season));
    expect(stat(line(), 'Starts')).toHaveTextContent(new RegExp(`^${secondStarts}$`));
    fireEvent.change(archive, { target: { value: String(first.league.season) } });
    expect(stat(line(), 'Games')).toHaveTextContent(new RegExp(`^${firstApps.length}$`));
    expect(stat(line(), 'Starts')).toHaveTextContent(new RegExp(`^${firstStarts}$`));
    expect(storage.bytes()).toBe(bytes);
    expect(storage.put).not.toHaveBeenCalled();
    view.unmount();
  }

  const legacy = structuredClone(active);
  const legacyFirst = legacy.seasonArchive![0];
  delete (appearances(legacyFirst, 'regular').find(player => player.starter)! as { starter?: boolean }).starter;
  const legacyStorage = storedWorld(legacy);
  const legacyBytes = legacyStorage.bytes();
  const view = await linkedRoutes('/nba-my-career?season=shared');
  fireEvent.click(await view.findByRole('button', { name: /Season archive/ }));
  fireEvent.change(view.getByRole('combobox', { name: 'Archived season' }), { target: { value: String(first.league.season) } });
  const line = view.getByRole('region', { name: 'Player season line' });
  expect(stat(line, 'Games')).toHaveTextContent(new RegExp(`^${firstApps.length}$`));
  expect(stat(line, 'Starts')).toHaveTextContent(/^Not recorded$/);
  expect(legacyStorage.bytes()).toBe(legacyBytes);
  expect(legacyStorage.put).not.toHaveBeenCalled();
});

afterEach(() => vi.unstubAllGlobals());

async function linkedRoutes(initialEntry: string) {
  const { default: Entry } = await import('@/components/nba-shared-season/NbaSharedSeasonEntry');
  return render(createElement(HelmetProvider, null, createElement(MemoryRouter, { initialEntries: [initialEntry] },
    createElement(Routes, null,
      createElement(Route, { path: '/nba-front-office', element: createElement(Entry, { role: 'front-office', children: null }) }),
      createElement(Route, { path: '/nba-my-career', element: createElement(Entry, { role: 'career', children: null }) }),
    ),
  )));
}

it('opens another NBA world and carries it between roles without changing the legacy save', async () => {
  const active = advanceNbaSharedSeason(createNbaSharedSeason(options), 2);
  const storage = storedWorld(active);
  const activeBytes = storage.bytes();
  const view = await linkedRoutes('/nba-front-office?season=shared');
  expect(await view.findByText(/Round 3 of 41/)).toBeVisible();
  const worlds = () => view.getByRole('navigation', { name: 'Shared NBA worlds' });
  expect(within(worlds()).getByRole('link', { name: 'World 1' })).toHaveAttribute('href', '/nba-front-office?season=shared');
  fireEvent.click(within(worlds()).getByRole('link', { name: 'World 2' }));
  const entry = await view.findByRole('button', { name: 'Start shared season' });
  fireEvent.change(view.getByLabelText('Player name'), { target: { value: 'Dana Orbit' } });
  fireEvent.change(view.getByLabelText('Team'), { target: { value: 'NYK' } });
  fireEvent.click(entry);
  expect(await view.findByText(/Dana Orbit · G/)).toBeVisible();
  expect(JSON.parse(storage.bytes('slot-2')).stagedPostseason).toEqual({ v: 1, stages: [] });
  expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2']);
  const slotTwo = storage.bytes('slot-2');

  const career = view.getByRole('link', { name: 'Player career' });
  expect(career).toHaveAttribute('href', '/nba-my-career?season=shared&slot=2');
  fireEvent.click(career);
  expect(await view.findByText(/Dana Orbit · G/)).toBeVisible();
  expect(view.queryByRole('button', { name: 'Start shared season' })).toBeNull();
  expect(storage.bytes('slot-2')).toBe(slotTwo);
  fireEvent.click(view.getByRole('button', { name: 'Play next round' }));
  expect(await view.findByText(/Round 2 of 41/)).toBeVisible();
  expect(storage.bytes()).toBe(activeBytes);

  fireEvent.click(within(worlds()).getByRole('link', { name: 'World 1' }));
  expect(await view.findByText(/Riley Mercer · G/)).toBeVisible();
  expect(view.getByText(/Round 3 of 41/)).toBeVisible();
  expect(storage.bytes()).toBe(activeBytes);
  expect(storage.bytes('slot-3')).toBeUndefined();
  expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-2']);
});

it('saves one deliberate rotation after a refused write and keeps both changes with the completed season', async () => {
  const sibling = createNbaSharedSeason(options);
  const opening = createNbaSharedSeason({ ...options, slot: 2 });
  const storage = storedWorld(sibling, { 'slot-2': opening });
  const original = storage.bytes('slot-2');
  const other = storage.bytes();
  const choice = `${options.name} takes Starter 1`;
  const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await office.findByRole('button', { name: 'Rotation' }));
  const firstStarter = office.getByLabelText(/^Starter 1 /);
  const former = opening.league.teams.BOS.rotation![0];
  expect(firstStarter).toHaveValue(former);
  storage.refuse(true);
  fireEvent.change(firstStarter, { target: { value: opening.athleteId } });
  expect(await office.findByRole('alert')).toHaveTextContent('The change could not be saved');
  expect(office.queryByText('Rotation history')).not.toBeInTheDocument();
  expect(storage.bytes('slot-2')).toBe(original);
  expect(storage.bytes()).toBe(other);
  storage.refuse(false);
  fireEvent.change(firstStarter, { target: { value: opening.athleteId } });
  fireEvent.click(await office.findByText('Rotation history'));
  expect(office.getByText(choice)).toBeVisible();
  const accepted = (await loadNbaSharedSeason(2))!;
  const decide = accepted.rotationEvents?.[0];
  expect(accepted.revision).toBe(1);
  expect(accepted.rotationEvents).toHaveLength(1);
  expect(decide).toMatchObject({
    kind: 'RotationChanged', version: 1, worldId: opening.id,
    actor: { kind: 'front-office', id: `${opening.id}:front-office:BOS` },
    timestamp: { season: 2026, round: 1 },
    payload: { selectedSlot: 0, moves: [
      { slot: 0, from: { id: former }, to: { id: opening.athleteId } },
      { slot: 4, from: { id: opening.athleteId }, to: { id: former } },
    ] },
  });
  expect(accepted.league).toEqual(setNbaSharedRotation(opening, 0, opening.athleteId).league);
  expect(accepted.results).toEqual(opening.results);
  expect(storage.put).toHaveBeenCalledTimes(2);
  const firstBytes = storage.bytes('slot-2');
  office.unmount();

  const career = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  fireEvent.click(await career.findByText('Rotation history'));
  expect(career.getByText(choice)).toBeVisible();
  expect(career.queryByRole('button', { name: 'Rotation' })).not.toBeInTheDocument();
  expect(storage.bytes('slot-2')).toBe(firstBytes);
  fireEvent.click(career.getByRole('button', { name: 'Play next round' }));
  await career.findByText(/Round 2 of 41/);
  const played = (await loadNbaSharedSeason(2))!;
  expect(played.games.map(game => game.minutes[opening.athleteId])).toEqual([36, 36]);
  expect(played.rotationEvents).toEqual([decide]);
  career.unmount();

  const manager = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await manager.findByRole('button', { name: 'Rotation' }));
  fireEvent.change(manager.getByLabelText(/^Starter 5 /), { target: { value: opening.athleteId } });
  fireEvent.click(await manager.findByText('Rotation history'));
  const restoredLabel = `${options.name} takes Starter 5`;
  await manager.findByText(restoredLabel);
  const restored = (await loadNbaSharedSeason(2))!;
  expect(restored.rotationEvents?.map(event => event.timestamp.round)).toEqual([1, 2]);
  expect(restored.league.teams.BOS.rotation).toEqual(opening.league.teams.BOS.rotation);
  expect(restored.results).toEqual(played.results);
  expect(restored.games).toEqual(played.games);
  expect(restored.injuryEvents).toEqual(played.injuryEvents);
  expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-2', 'slot-2', 'slot-2']);
  manager.unmount();

  const reopened = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  fireEvent.click(await reopened.findByRole('button', { name: 'Sim regular season' }));
  fireEvent.click(await reopened.findByRole('button', { name: 'Play postseason' }, { timeout: 10000 }));
  await reopened.findByRole('button', { name: 'Start next season' });
  const completed = (await loadNbaSharedSeason(2))!;
  fireEvent.click(await reopened.findByRole('button', { name: 'Start next season' }));
  await reopened.findByText('2027 season');
  const next = (await loadNbaSharedSeason(2))!;
  expect(next.rotationEvents).toBeUndefined();
  expect(next.seasonArchive?.[0].rotationEvents).toEqual(restored.rotationEvents);
  expect(next.seasonArchive?.[0].results).toEqual(completed.results);
  const final = storage.bytes('slot-2');
  const writes = storage.put.mock.calls.length;
  fireEvent.click(reopened.getByRole('button', { name: 'Season archive' }));
  fireEvent.click(reopened.getByText('Rotation history'));
  expect(reopened.getByText(choice)).toBeVisible();
  expect(reopened.getByText(restoredLabel)).toBeVisible();
  expect(storage.bytes('slot-2')).toBe(final);
  expect(storage.bytes()).toBe(other);
  expect(storage.put).toHaveBeenCalledTimes(writes);
  reopened.unmount();
  const archiveOffice = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await archiveOffice.findByRole('button', { name: 'Season archive' }));
  fireEvent.click(archiveOffice.getByText('Rotation history'));
  expect(archiveOffice.getByText(choice)).toBeVisible();
  expect(archiveOffice.getByText(restoredLabel)).toBeVisible();
  expect(storage.bytes('slot-2')).toBe(final);
  expect(storage.put).toHaveBeenCalledTimes(writes);
}, 15000);

it('keeps legacy rotation bytes and refuses unwitnessed, forged, stale or duplicate rotation changes', async () => {
  const opening = createNbaSharedSeason(options);
  const legacy = setNbaSharedRotation(opening, 0, opening.athleteId);
  const storage = storedWorld(legacy);
  const before = storage.bytes();
  const command = { worldId: legacy.id, season: 2026, round: 1, slot: 7, playerId: legacy.athleteId, role: 'front-office' } as const;
  await expect(loadNbaSharedSeason()).resolves.toEqual(legacy);
  expect(legacy.rotationEvents).toBeUndefined();
  await expect(commitNbaSharedSeason(legacy, world => world && setNbaSharedRotationWithReceipt(world, { ...command, role: 'career' })))
    .resolves.toEqual(legacy);
  await expect(commitNbaSharedSeason(legacy, world => world && setNbaSharedRotation(world, command.slot, command.playerId)))
    .rejects.toThrow('Rotation history must match the accepted lineup change.');
  const forged = setNbaSharedRotationWithReceipt(legacy, command);
  for (const move of forged.rotationEvents![0].payload.moves) {
    const player = move.from.id === legacy.athleteId ? move.from : move.to;
    player.name = 'Fabricated name';
  }
  await expect(commitNbaSharedSeason(legacy, () => forged)).rejects.toThrow('Rotation history must match the accepted lineup change.');
  expect(storage.bytes()).toBe(before);
  expect(storage.put).not.toHaveBeenCalled();

  const apply = (world: NbaSharedSeason | null) => world && setNbaSharedRotationWithReceipt(world, command);
  const benched = (await commitNbaSharedSeason(legacy, apply))!;
  const accepted = storage.bytes();
  await expect(commitNbaSharedSeason(legacy, apply)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  await expect(commitNbaSharedSeason(benched, apply)).resolves.toEqual(benched);
  expect(storage.bytes()).toBe(accepted);
  expect(storage.put).toHaveBeenCalledTimes(1);

  const restored = (await commitNbaSharedSeason(benched, world => world && setNbaSharedRotationWithReceipt(world, { ...command, slot: 0 })))!;
  expect(restored.league.teams.BOS.rotation).toEqual(legacy.league.teams.BOS.rotation);
  expect(restored.rotationEvents?.map(event => event.timestamp.round)).toEqual([1, 1]);
  expect(new Set(restored.rotationEvents?.map(event => event.id)).size).toBe(2);
  await expect(loadNbaSharedSeason()).resolves.toEqual(restored);
});

it('records postseason preparation but leaves a completed season closed to lineup changes', async () => {
  const opening = createNbaSharedSeason(options);
  const regular = advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS);
  const storage = storedWorld(regular);
  const command = { worldId: regular.id, season: 2026, round: 42, role: 'front-office', slot: 0, playerId: regular.athleteId } as const;
  const prepared = (await commitNbaSharedSeason(regular, world => world && setNbaSharedRotationWithReceipt(world, command)))!;
  expect(prepared.rotationEvents?.[0].timestamp).toEqual({ season: 2026, round: 42 });
  expect(prepared.results).toEqual(regular.results);
  const complete = (await commitNbaSharedSeason(prepared, world => world && advanceNbaSharedSeason(world)))!;
  expect(complete.rotationEvents).toEqual(prepared.rotationEvents);
  const saved = storage.bytes();
  await expect(commitNbaSharedSeason(complete, world => world && setNbaSharedRotationWithReceipt(world, { ...command, slot: 4 })))
    .resolves.toEqual(complete);
  expect(storage.bytes()).toBe(saved);
  expect(storage.put).toHaveBeenCalledTimes(2);
});

it('requires an unambiguous slot link before opening a world', async () => {
  const active = createNbaSharedSeason(options);
  const storage = storedWorld(active);
  for (const search of ['slot=', 'slot=0', 'slot=02', 'slot=4', 'slot=2&slot=3']) {
    expect(nbaSharedRequestedSlot(new URLSearchParams(search))).toBeNull();
  }
  expect(nbaSharedRequestedSlot(new URLSearchParams('slot=3'))).toBe(3);
  const view = await linkedRoutes('/nba-my-career?season=shared&slot=2&slot=3');
  expect(view.getByRole('heading', { name: 'Choose a shared NBA world' })).toBeVisible();
  expect(storage.get).not.toHaveBeenCalled();
  expect(storage.put).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole('link', { name: 'World 1' }));
  expect(await view.findByText(/Riley Mercer · G/)).toBeVisible();
  expect(storage.get.mock.calls).toEqual([['active']]);
  expect(storage.put).not.toHaveBeenCalled();
  expect(storage.bytes()).toBe(JSON.stringify(active));
});

it('isolates same-seed worlds, occupied slots, paused date jobs and completed archives', async () => {
  const active = createNbaSharedSeason(options);
  const second = createNbaSharedSeason({ ...options, slot: 2 });
  const third = createNbaSharedSeason({ ...options, slot: 3 });
  expect(new Set([active.id, second.id, third.id]).size).toBe(3);
  expect(second.seed).toBe(active.seed);
  expect(active).not.toHaveProperty('slot');
  const storage = storedWorld(active);
  const originalActive = storage.bytes();
  await expect(commitNbaSharedSeason(null, () => second, 3)).rejects.toThrow(unreadable);
  expect(storage.bytes('slot-3')).toBeUndefined();
  expect(storage.put).not.toHaveBeenCalled();
  await expect(commitNbaSharedSeason(null, () => second, 2)).resolves.toEqual(second);
  await expect(commitNbaSharedSeason(null, () => third, 3)).resolves.toEqual(third);
  await expect(commitNbaSharedSeason(null, () => second, 2)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  await expect(commitNbaSharedSeason(active, world => world && advanceNbaSharedSeason(world), 2))
    .rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-3']);

  const date = nbaSharedRoundWindows(second)[11].end;
  const job = planNbaSharedDateAdvance(second, date)!;
  const paused = (await commitNbaSharedSeason(second, world => world && advanceNbaSharedDateBatch(world, job, 'career'), 2))!;
  expect(paused.league.round).toBe(6);
  expect(paused.dateAdvance).toMatchObject({ worldId: second.id, throughDate: date });
  expect(paused.matchEvents?.every(event => event.worldId === second.id)).toBe(true);
  expect(await loadNbaSharedSeason(1)).toEqual(active);
  const advanced = (await commitNbaSharedSeason(third, world => world && advanceNbaSharedSeasonWithEvents(world, {
    worldId: world.id, season: world.league.season, round: world.league.round, role: 'front-office', action: 'play-round',
  }), 3))!;
  expect(advanced.league.round).toBe(2);
  expect(advanced.matchEvents?.every(event => event.worldId === third.id)).toBe(true);
  expect(advanced).not.toHaveProperty('dateAdvance');
  expect(await loadNbaSharedSeason(2)).toEqual(paused);

  const progress = (action: 'sim-regular-season' | 'play-postseason') => (world: NbaSharedSeason | null) => world && advanceNbaSharedSeasonWithEvents(world, {
    worldId: world.id, season: world.league.season, round: world.league.round, role: 'career', action,
  });
  const regular = (await commitNbaSharedSeason(paused, progress('sim-regular-season'), 2))!;
  const finished = (await commitNbaSharedSeason(regular, progress('play-postseason'), 2))!;
  const next = (await commitNbaSharedSeason(finished, world => world && startNextNbaSharedSeason(world), 2))!;
  expect(next).toMatchObject({ slot: 2, id: second.id, league: { season: 2027, round: 1 } });
  expect(next.seasonArchive![0].results).toEqual(finished.results);
  expect(next.seasonArchive![0].matchEvents?.every(event => event.worldId === second.id)).toBe(true);
  expect(next).not.toHaveProperty('dateAdvance');
  expect(await loadNbaSharedSeason(3)).toEqual(advanced);
  expect(storage.bytes()).toBe(originalActive);

  const copied = storedWorld(active, { 'slot-2': active });
  await expect(loadNbaSharedSeason(2)).rejects.toThrow(unreadable);
  expect(copied.bytes('slot-2')).toBe(originalActive);
  expect(copied.put).not.toHaveBeenCalled();
});

function nextYearMarket(team = 'OKC', seed = 1956) {
  const opening = createNbaSharedSeason({ ...options, team, seed });
  const finished = advanceNbaSharedSeason(advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS));
  return startNextNbaSharedSeason(finished, previewNbaSharedDraft(finished)?.prospects[0]?.id);
}

it.each(['missing-club', 'short-roster'] as const)('refuses an opening NBA save with a %s before playing the booked slate', async defect => {
  const opening = createNbaSharedSeason(options);
  const otherClub = opening.league.schedule![0].flatMap(fixture => fixture.split('-')).find(club => club !== opening.team)!;
  if (defect === 'missing-club') delete opening.league.teams[otherClub];
  else opening.league.teams[otherClub].players = opening.league.teams[otherClub].players.slice(0, 7);
  const storage = storedWorld(opening);
  const bytes = storage.bytes();
  await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
  expect(storage.bytes()).toBe(bytes);
  expect(storage.put).not.toHaveBeenCalled();
});

it('opens and plays a legal signed roster whose first fixture needs to wait for eligible players', async () => {
  const opening = createNbaSharedSeason(options);
  const [short] = opening.league.schedule![0][0].split('-');
  opening.league.teams[short].players.slice(4).forEach(player => { player.out = 4; });
  const storage = storedWorld(opening);
  const original = storage.bytes();
  await expect(loadNbaSharedSeason()).resolves.toEqual(opening);
  expect(storage.bytes()).toBe(original);
  const played = (await commitNbaSharedSeason(opening, world => world && advanceNbaSharedSeasonWithEvents(world, {
    worldId: world.id, season: world.league.season, round: world.league.round, role: 'front-office', action: 'play-round',
  })))!;
  expect(played.league.round).toBe(2);
  expect(played.results).toHaveLength(30);
  expect(played.results[0].availabilityDelay).toMatchObject({
    required: 8, clubs: expect.arrayContaining([expect.objectContaining({ team: short })]),
  });
  expect(played.league.teams[short].players).toHaveLength(14);
  await expect(loadNbaSharedSeason()).resolves.toEqual(played);
  expect(storage.put).toHaveBeenCalledTimes(1);
});


function tradeOffer(world: NbaSharedSeason, expected: ReturnType<typeof nbaTrade>) {
  const partner = 'NYK';
  const home = world.league.teams[world.team];
  const other = world.league.teams[partner];
  for (const outgoing of home.players) {
    if (outgoing.id === world.athleteId) continue;
    for (const incoming of other.players) {
      if (nbaTrade({ ...home }, { ...other }, outgoing.id, incoming.id, false, world.league.cap, world.league.taxScale) === expected) {
        return { partner, outgoing, incoming };
      }
    }
  }
  throw new Error('The real saved league did not offer a trade with this result.');
}

function selectTrade({ partner, outgoing, incoming }: ReturnType<typeof tradeOffer>) {
  fireEvent.change(screen.getByRole('combobox', { name: 'Trade partner' }), { target: { value: partner } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Offer player' }), { target: { value: outgoing.id } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Request player' }), { target: { value: incoming.id } });
  fireEvent.click(screen.getByRole('button', { name: 'Offer trade' }));
}

it('reopens an accepted real trade in both linked roles without another save', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options));
  const storage = storedWorld(opening);
  const choice = tradeOffer(opening, 'accepted');
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  fireEvent.click(await office.findByRole('button', { name: /^Trades/ }));
  selectTrade(choice);
  const mention = (text: string) => text.includes('Trade complete.') && text.includes(choice.incoming.name) && text.includes(choice.outgoing.name);
  await office.findByText(mention);
  const acceptedBytes = storage.bytes();
  const accepted = JSON.parse(acceptedBytes) as NbaSharedSeason;
  expect(accepted.revision).toBe(opening.revision + 1);
  const home = { ...opening.league.teams[opening.team] };
  const away = { ...opening.league.teams[choice.partner] };
  expect(nbaTrade(home, away, choice.outgoing.id, choice.incoming.id, false, opening.league.cap, opening.league.taxScale)).toBe('accepted');
  expect(accepted.league).toEqual({ ...opening.league, teams: { ...opening.league.teams, [opening.team]: home, [choice.partner]: away } });
  expect(accepted.games).toEqual(opening.games);
  expect(accepted.results).toEqual(opening.results);
  expect(accepted.rotationEvents).toBeUndefined();
  expect(accepted.trades).toEqual([{
    sequence: 1, round: opening.league.round, partner: choice.partner,
    outgoing: { id: choice.outgoing.id, name: choice.outgoing.name },
    incoming: { id: choice.incoming.id, name: choice.incoming.name },
  }]);
  expect(storage.put).toHaveBeenCalledTimes(1);
  office.unmount();

  const career = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  await career.findByText(mention);
  expect(career.queryByRole('combobox', { name: 'Trade partner' })).toBeNull();
  expect(storage.bytes()).toBe(acceptedBytes);
  expect(storage.put).toHaveBeenCalledTimes(1);
});

it('accepts a trade before settling the deadline round and closes the desk once that round commits', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options), 26);
  const storage = storedWorld(opening);
  const windows = nbaSharedRoundWindows(opening);
  expect(windows[26]).toEqual({ round: 27, start: '2027-02-08', end: '2027-02-11' });
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  fireEvent.click(await office.findByRole('button', { name: /^Trades/ }));
  expect(office.getByText(/^Trade deadline/)).toHaveTextContent('2027-02-11');
  const choice = tradeOffer(opening, 'accepted');
  selectTrade(choice);
  await office.findByText(/^Trade complete/);
  const accepted = (await loadNbaSharedSeason())!;
  expect(accepted.trades?.[0]).toMatchObject({ sequence: 1, round: 27, outgoing: { id: choice.outgoing.id }, incoming: { id: choice.incoming.id } });
  expect(storage.put).toHaveBeenCalledTimes(1);

  fireEvent.click(office.getByRole('button', { name: 'Back to season' }));
  fireEvent.click(office.getByRole('button', { name: 'Schedule and results' }));
  const panel = office.getByRole('region', { name: 'Calendar advance' });
  expect(panel).toHaveTextContent('Playing through round 27 will close trades for this season.');
  fireEvent.click(within(panel).getByRole('button', { name: 'Sim to date' }));
  await waitFor(() => expect(office.container.querySelector('[data-shared-calendar-preview]')).toHaveTextContent('Play round 28'));
  expect(office.getByRole('region', { name: 'Calendar advance' })).not.toHaveTextContent('will close trades');
  const after = (await loadNbaSharedSeason())!;
  expect(after.league.round).toBe(28);
  expect(after.trades).toEqual(accepted.trades);
  expect(after.results).toHaveLength(27 * 30);

  fireEvent.click(office.getByRole('button', { name: 'Back to season' }));
  fireEvent.click(office.getByRole('button', { name: /^Trades/ }));
  expect(office.getByText(/^The trade deadline passed/)).toHaveTextContent('2027-02-11');
  expect(office.getByRole('button', { name: 'Offer trade' })).toBeDisabled();
  expect(office.getByText(/^Trade complete/)).toBeVisible();
  const { partner, outgoing, incoming } = tradeOffer(after, 'accepted');
  const bytes = storage.bytes();
  expect(resolveNbaSharedTrade(after, partner, outgoing.id, incoming.id)).toEqual({ outcome: 'closed', world: after });
  await expect(commitNbaSharedSeason(after, current => current && tradeNbaSharedPlayers(current, partner, outgoing.id, incoming.id)))
    .resolves.toEqual(after);
  expect(storage.put).toHaveBeenCalledTimes(2);
  expect(storage.bytes()).toBe(bytes);
});

it('keeps late trades from older calendars and refuses a forged late trade in a dated season or archive', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options), 27);
  const { tradeDeadline: _deadline, ...calendar } = opening.calendar!;
  const legacy = { ...opening, calendar };
  const choice = tradeOffer(legacy, 'accepted');
  const legacyStorage = storedWorld(legacy);
  const before = legacyStorage.bytes();
  await expect(loadNbaSharedSeason()).resolves.toEqual(legacy);
  expect(legacyStorage.bytes()).toBe(before);
  const accepted = (await commitNbaSharedSeason(legacy, current => current && tradeNbaSharedPlayers(
    current, choice.partner, choice.outgoing.id, choice.incoming.id,
  )))!;
  expect(accepted.trades?.[0].round).toBe(28);
  expect(accepted.calendar).toEqual(calendar);
  expect(legacyStorage.put).toHaveBeenCalledTimes(1);

  const forged = { ...accepted, calendar: opening.calendar };
  const datedStorage = storedWorld(opening);
  await expect(commitNbaSharedSeason(opening, () => forged)).rejects.toThrow(unreadable);
  await expect(commitNbaSharedSeason(opening, () => ({ ...forged, trades: undefined }))).rejects.toThrow(/Trade history/);
  expect(datedStorage.put).not.toHaveBeenCalled();
  expect(datedStorage.bytes()).toBe(JSON.stringify(opening));
  const rejectedLoad = storedWorld(forged);
  await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
  expect(rejectedLoad.bytes()).toBe(JSON.stringify(forged));

  const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(accepted, NBA_SHARED_ROUNDS));
  const next = startNextNbaSharedSeason(complete);
  expect(next.seasonArchive?.[0].calendar).toEqual(calendar);
  expect(next.seasonArchive?.[0].trades).toEqual(accepted.trades);
  const damaged = { ...next, seasonArchive: [{ ...next.seasonArchive![0], calendar: opening.calendar }] };
  const damagedStorage = storedWorld(damaged);
  await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
  expect(damagedStorage.bytes()).toBe(JSON.stringify(damaged));
  expect(damagedStorage.put).not.toHaveBeenCalled();
});

it.each(['current', 'earlier'] as const)('holds opening roster membership on a %s calendar without a trade record', async edition => {
  const modern = createNbaSharedSeason(options);
  const { tradeDeadline: _deadline, ...earlierCalendar } = modern.calendar!;
  const opening = edition === 'current' ? modern : { ...modern, calendar: earlierCalendar };
  const storage = storedWorld(opening);
  const bytes = storage.bytes();
  const changed = structuredClone(opening);
  const first = changed.league.teams.NYK.players;
  const second = changed.league.teams.CLE.players;
  expect(first[0].id).not.toBe(second[0].id);
  [first[0], second[0]] = [second[0], first[0]];
  expect(first[0].id).toBe(opening.league.teams.CLE.players[0].id);
  await expect(commitNbaSharedSeason(opening, () => changed)).rejects.toThrow(/Trade history/);
  expect(storage.put).not.toHaveBeenCalled();
  expect(storage.bytes()).toBe(bytes);
});

it('keeps a rejected offer and storage refusal distinct in the linked trade room', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options));
  const storage = storedWorld(opening);
  const saved = storage.bytes();
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  fireEvent.click(await screen.findByRole('button', { name: /^Trades/ }));

  storage.refuse(true);
  selectTrade(tradeOffer(opening, 'accepted'));
  await screen.findByText('The change could not be saved. Your previous season is safe. Try the action again.');
  expect(screen.queryByText(/Trade did not go through|other team declined/i)).toBeNull();
  expect(screen.queryByText(/Trade complete/)).toBeNull();
  expect(storage.put).toHaveBeenCalledTimes(1);
  expect(storage.bytes()).toBe(saved);

  storage.refuse(false);
  selectTrade(tradeOffer(opening, 'rejected'));
  await screen.findByText('The other team declined this offer.');
  expect(screen.queryByText(/could not be saved/)).toBeNull();
  expect(storage.put).toHaveBeenCalledTimes(1);
  expect(storage.bytes()).toBe(saved);

  selectTrade(tradeOffer(opening, 'invalid'));
  await screen.findByText('This offer does not fit the current rosters or salary rules.');
  expect(screen.queryByText('The other team declined this offer.')).toBeNull();
  expect(storage.put).toHaveBeenCalledTimes(1);
  expect(storage.bytes()).toBe(saved);
});

it('reads both receipts when the same player moves twice in one round', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options));
  const storage = storedWorld(opening);
  const first = (await commitNbaSharedSeason(opening, world => world && tradeNbaSharedPlayers(world, 'NYK', 'BOS-1', 'NYK-2')))!;
  const second = (await commitNbaSharedSeason(first, world => world && tradeNbaSharedPlayers(world, 'CLE', 'NYK-2', 'CLE-13')))!;
  expect(second.league.teams.CLE.players.some(player => player.id === 'NYK-2')).toBe(true);
  expect(second.trades).toHaveLength(2);
  expect(second.trades![0]).toEqual(first.trades![0]);
  expect(second.trades!.map(({ sequence, round, partner, outgoing, incoming }) =>
    [sequence, round, partner, outgoing.id, incoming.id])).toEqual([
    [1, 2, 'NYK', 'BOS-1', 'NYK-2'],
    [2, 2, 'CLE', 'NYK-2', 'CLE-13'],
  ]);
  expect(second.results).toEqual(opening.results);
  const before = storage.bytes();
  expect(await loadNbaSharedSeason()).toEqual(second);
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const view = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  fireEvent.click(await view.findByText('Earlier trades'));
  for (const receipt of second.trades!) {
    expect(view.getByText(text => text.includes('Trade complete.') && text.includes(receipt.incoming.name)
      && text.includes(receipt.outgoing.name))).toBeVisible();
  }
  expect(storage.bytes()).toBe(before);
  expect(storage.put).toHaveBeenCalledTimes(2);
});

it('rejects stale, invented and erased trade receipts and keeps the exact history through rollover', async () => {
  const opening = advanceNbaSharedSeason(createNbaSharedSeason(options));
  const storage = storedWorld(opening);
  const { partner, outgoing, incoming } = tradeOffer(opening, 'accepted');
  const offer = (world: NbaSharedSeason | null) => world && tradeNbaSharedPlayers(world, partner, outgoing.id, incoming.id);
  const accepted = (await commitNbaSharedSeason(opening, offer))!;
  expect(accepted.trades).toHaveLength(1);
  const held = storage.bytes();
  await expect(commitNbaSharedSeason(opening, offer)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  await expect(commitNbaSharedSeason(accepted, current => ({ ...current!, trades: undefined }))).rejects.toThrow(/Trade history/);
  await expect(commitNbaSharedSeason(accepted, current => ({
    ...current!, trades: [{ ...current!.trades![0], round: 1 }],
  }))).rejects.toThrow(/Trade history/);
  await expect(commitNbaSharedSeason(accepted, current => ({
    ...current!, trades: [{ ...current!.trades![0], incoming: { id: incoming.id, name: 'Invented name' } }],
  }))).rejects.toThrow(unreadable);
  expect(await commitNbaSharedSeason(accepted, offer)).toEqual(accepted);
  expect(storage.bytes()).toBe(held);
  expect(storage.put).toHaveBeenCalledTimes(1);

  const turn = (action: 'sim-regular-season' | 'play-postseason', count = 1) => (world: NbaSharedSeason | null) =>
    world && advanceNbaSharedSeasonWithEvents(world, {
      worldId: world.id, season: world.league.season, round: world.league.round, action, role: 'front-office',
    }, count);
  const regular = (await commitNbaSharedSeason(accepted, turn('sim-regular-season', NBA_SHARED_ROUNDS)))!;
  expect(regular.phase).toBe('postseason');
  expect(regular.results.slice(0, accepted.results.length)).toEqual(accepted.results);
  const complete = (await commitNbaSharedSeason(regular, turn('play-postseason')))!;
  expect(complete.phase).toBe('complete');
  const next = (await commitNbaSharedSeason(complete, current => current && startNextNbaSharedSeason(current)))!;
  expect(next).not.toHaveProperty('trades');
  const archived = next.seasonArchive![0];
  expect(archived.trades).toEqual(accepted.trades);
  expect(archived.results).toEqual(complete.results);
  expect(archived.games).toEqual(complete.games);
  expect(archived.league).toEqual(complete.league);
  const after = storage.bytes();
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  for (const role of ['front-office', 'career'] as const) {
    const view = render(createElement(MemoryRouter, null, createElement(Board, { role })));
    fireEvent.click(await view.findByRole('button', { name: /^Season archive/ }));
    expect(await view.findByText(text => text.includes('Trade complete.') && text.includes(incoming.name)
      && text.includes(outgoing.name))).toBeVisible();
    view.unmount();
  }
  expect(await loadNbaSharedSeason()).toEqual(next);
  expect(storage.bytes()).toBe(after);
  expect(storage.put).toHaveBeenCalledTimes(4);
});

it('offers a minimum signing from the linked market only in Front office', async () => {
  const opening = nextYearMarket();
  const storage = storedWorld(opening);
  const [selected, other] = nbaSharedMinimumAgents(opening);
  expect(other).toBeDefined();
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  const market = await office.findByRole('button', { name: /free agents/i });
  fireEvent.click(market);
  const selector = office.getByRole('combobox', { name: 'Free agent' });
  expect(selector).toBeEnabled();
  expect(storage.put).not.toHaveBeenCalled();
  fireEvent.change(selector, { target: { value: selected.id } });
  fireEvent.click(office.getByRole('button', { name: 'Sign for one year' }));
  await office.findByText(text => text.startsWith(`Signed ${selected.name} ·`));
  const signedBytes = storage.bytes();
  expect(storage.put).toHaveBeenCalledTimes(1);
  office.unmount();

  const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  await athlete.findByText('2027 season');
  expect(athlete.getByText(text => text.startsWith(`Signed ${selected.name} ·`))).toBeVisible();
  expect(athlete.queryByRole('button', { name: /free agents/i })).toBeNull();
  expect(athlete.queryByRole('button', { name: 'Sign for one year' })).toBeNull();
  expect(storage.bytes()).toBe(signedBytes);
  athlete.unmount();
});

it('commits a training event with its rating change and keeps it in the finished season', async () => {
  const initial = createNbaSharedSeason(options);
  const storage = storedWorld(initial);
  const before = storage.bytes();
  const train = (world: NbaSharedSeason | null) => world && trainNbaSharedAthlete(world);

  storage.refuse(true);
  await expect(commitNbaSharedSeason(initial, train)).rejects.toThrow('Storage quota exhausted');
  expect(storage.bytes()).toBe(before);
  storage.refuse(false);
  const saved = (await commitNbaSharedSeason(initial, train))!;
  expect(saved).toMatchObject({ trainingSessions: 1, trainedRound: 1, trainingEvents: [{
    kind: 'TrainingCompleted', version: 1, worldId: initial.id, timestamp: { season: 2026, round: 1 },
    references: { club: 'BOS' }, payload: { overallBefore: 81, overallAfter: 82 },
  }] });
  expect(storage.put.mock.calls[0][0]).toEqual(saved);
  const bytes = storage.bytes();
  await expect(commitNbaSharedSeason(initial, train)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  await expect(commitNbaSharedSeason(saved, train)).resolves.toEqual(saved);
  await expect(commitNbaSharedSeason(saved, world => ({ ...world!, trainingEvents: undefined })))
    .rejects.toThrow('The training record must match the accepted athlete session.');
  expect(storage.bytes()).toBe(bytes);

  const complete = (await commitNbaSharedSeason(saved, world => advanceNbaSharedSeason(advanceNbaSharedSeason(world!, NBA_SHARED_ROUNDS))))!;
  const next = (await commitNbaSharedSeason(complete, world => startNextNbaSharedSeason(world!)))!;
  expect(next.trainingEvents).toBeUndefined();
  expect(next.seasonArchive![0].trainingEvents).toEqual(saved.trainingEvents);
  expect(next.seasonArchive![0].results).toEqual(complete.results);
  await expect(loadNbaSharedSeason()).resolves.toEqual(next);
});

it('shows the committed training event and its saved round window in both roles and the archive', async () => {
  const opening = createNbaSharedSeason(options);
  const [round] = nbaSharedRoundWindows(opening);
  const storage = storedWorld(opening);
  const training = async (view: Awaited<ReturnType<typeof linkedRoutes>>, dates: string[]) => {
    fireEvent.click(await view.findByText('Training history'));
    const row = view.getByText('Round 1 · Overall 81 to 82');
    expect(row).toBeVisible();
    expect([...row.querySelectorAll('time')].map(date => date.dateTime)).toEqual(dates);
  };
  const dates = [round.start, round.end];
  const view = await linkedRoutes('/nba-my-career?season=shared');
  fireEvent.click(await view.findByRole('button', { name: 'Train player' }));
  await training(view, dates);
  const committed = storage.bytes();
  fireEvent.click(view.getByRole('link', { name: 'Front office' }));
  await training(view, dates);
  expect(view.queryByRole('button', { name: 'Train player' })).toBeNull();
  expect(storage.bytes()).toBe(committed);
  view.unmount();

  const trained = (await loadNbaSharedSeason())!;
  const complete = (await commitNbaSharedSeason(trained, world => advanceNbaSharedSeason(advanceNbaSharedSeason(world!, NBA_SHARED_ROUNDS))))!;
  const rolled = (await commitNbaSharedSeason(complete, world => startNextNbaSharedSeason(world!)))!;
  expect(rolled.seasonArchive![0].trainingEvents).toEqual(trained.trainingEvents);
  expect(rolled.seasonArchive![0].results).toEqual(complete.results);
  expect(nbaSharedRoundWindows(rolled)[0].start).not.toBe(round.start);
  const archiveBytes = storage.bytes();
  const archive = await linkedRoutes('/nba-front-office?season=shared');
  fireEvent.click(await archive.findByRole('button', { name: 'Season archive' }));
  await training(archive, dates);
  expect(storage.bytes()).toBe(archiveBytes);
  archive.unmount();

  const earlier = structuredClone(rolled);
  delete earlier.seasonArchive![0].calendar;
  const earlierStorage = storedWorld(earlier);
  const earlierBytes = earlierStorage.bytes();
  const earlierArchive = await linkedRoutes('/nba-my-career?season=shared');
  fireEvent.click(await earlierArchive.findByRole('button', { name: 'Season archive' }));
  await training(earlierArchive, []);
  expect(earlierStorage.bytes()).toBe(earlierBytes);
  expect(earlierStorage.put).not.toHaveBeenCalled();
  earlierArchive.unmount();

  const previous = JSON.parse(committed) as NbaSharedSeason;
  delete previous.trainingEvents;
  const legacy = storedWorld(previous);
  const oldBytes = legacy.bytes();
  await expect(loadNbaSharedSeason()).resolves.toEqual(previous);
  expect(legacy.bytes()).toBe(oldBytes);
  expect(legacy.put).not.toHaveBeenCalled();
});

it('refuses an unsourced same-season athlete rating change without changing the save', async () => {
  const initial = createNbaSharedSeason(options);
  const storage = storedWorld(initial);
  const before = storage.bytes();
  await expect(commitNbaSharedSeason(initial, world => {
    const modified = structuredClone(world!);
    modified.league.teams.BOS.players.find(player => player.id === modified.athleteId)!.ovr += 1;
    return modified;
  })).rejects.toThrow('The training record must match the accepted athlete session.');
  expect(storage.bytes()).toBe(before);
  expect(storage.put).not.toHaveBeenCalled();
});

it('refuses a changed or omitted injury diagnosis when the real saved round produced it', async () => {
  const opening = createNbaSharedSeason({ ...options, seed: 26 });
  const storage = storedWorld(opening);
  const before = storage.bytes();
  const command = { worldId: opening.id, season: 2026, round: 1, role: 'front-office', action: 'play-round' } as const;
  const advanced = advanceNbaSharedSeasonWithEvents(opening, command);
  expect(advanced.injuryEvents).toHaveLength(1);
  const altered = structuredClone(advanced);
  altered.injuryEvents![0].payload.initialRecoveryRounds = 3;
  const missing = { ...advanced, injuryEvents: undefined };
  for (const corrupted of [altered, missing]) {
    await expect(commitNbaSharedSeason(opening, () => corrupted)).rejects.toThrow('Injury history must match the accepted rounds.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);
  }
  const accepted = (await commitNbaSharedSeason(opening, world => world && advanceNbaSharedSeasonWithEvents(world, command)))!;
  const pure = advanceNbaSharedSeason(opening);
  expect(accepted.results).toEqual(pure.results);
  expect(accepted.games).toEqual(pure.games);
  expect(accepted.league).toEqual(pure.league);
  expect(accepted.injuryEvents).toEqual(advanced.injuryEvents);
});

it('saves the actual injury estimate once and reopens it in both roles after rehab and rollover', async () => {
  const opening = createNbaSharedSeason({ ...options, seed: 26, slot: 2 });
  const sibling = createNbaSharedSeason(options);
  const storage = storedWorld(sibling, { 'slot-2': opening });
  const original = storage.bytes('slot-2');
  const legacyBytes = storage.bytes();
  const estimate = 'Round 1 · Initial recovery estimate 2 rounds';
  const career = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  const play = await career.findByRole('button', { name: 'Play next round' });
  expect(career.queryByText('Injury history')).not.toBeInTheDocument();
  storage.refuse(true);
  fireEvent.click(play);
  await career.findByRole('alert');
  expect(storage.bytes('slot-2')).toBe(original);
  expect(career.queryByText('Injury history')).not.toBeInTheDocument();
  storage.refuse(false);
  fireEvent.click(play);
  await career.findByText('2 injury rounds remaining');
  fireEvent.click(career.getByText('Injury history'));
  expect(career.getAllByText(estimate)).toHaveLength(1);
  expect(career.getByText(estimate)).toBeVisible();
  const hurt = (await loadNbaSharedSeason(2))!;
  expect(hurt.revision).toBe(1);
  expect(hurt.injuryEvents).toHaveLength(1);
  expect(hurt.rotationEvents).toBeUndefined();
  const rehab = career.getByRole('button', { name: 'Rehab session' });
  fireEvent.click(rehab);
  await career.findByText('1 injury round remaining');
  expect(career.getByText(estimate)).toBeVisible();
  const repaired = (await loadNbaSharedSeason(2))!;
  expect(repaired.injuryEvents).toEqual(hurt.injuryEvents);
  expect(repaired.rehabSessions).toHaveLength(1);
  expect(repaired.rotationEvents).toBeUndefined();
  expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-2', 'slot-2']);
  const afterRehab = storage.bytes('slot-2');
  career.unmount();

  const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
  fireEvent.click(await office.findByText('Injury history'));
  expect(office.getByText(estimate)).toBeVisible();
  expect(storage.bytes('slot-2')).toBe(afterRehab);
  fireEvent.click(office.getByRole('button', { name: 'Sim regular season' }));
  fireEvent.click(await office.findByRole('button', { name: 'Play postseason' }, { timeout: 10000 }));
  fireEvent.click(await office.findByRole('button', { name: 'Start next season' }));
  await office.findByText('2027 season');
  const rolled = (await loadNbaSharedSeason(2))!;
  expect(rolled.injuryEvents).toBeUndefined();
  expect(rolled.seasonArchive?.[0].injuryEvents?.[0]).toEqual(hurt.injuryEvents?.[0]);
  expect(rolled.seasonArchive?.[0].rehabSessions).toEqual(repaired.rehabSessions);
  const exact = storage.bytes('slot-2');
  const writes = storage.put.mock.calls.length;
  function checkArchive() {
    fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
    fireEvent.click(screen.getByText('Injury history'));
    expect(screen.getByText(estimate)).toBeVisible();
    expect(storage.bytes()).toBe(legacyBytes);
    expect(storage.bytes('slot-2')).toBe(exact);
    expect(storage.put).toHaveBeenCalledTimes(writes);
  }
  checkArchive();
  office.unmount();
  const reopened = await linkedRoutes('/nba-my-career?season=shared&slot=2');
  await reopened.findByText('2027 season');
  checkArchive();
}, 15000);

it('lets only the athlete use a preparation slot to shorten an actual injury, with exact refusal and retry', async () => {
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const injured = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, seed: 26 }));
  const player = injured.league.teams[injured.team].players.find(row => row.id === injured.athleteId)!;
  expect(player.out).toBe(2);
  const storage = storedWorld(injured);
  const before = storage.bytes();

  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  expect(await office.findByText('2 injury rounds remaining')).toBeVisible();
  expect(office.queryByText('Injury history')).not.toBeInTheDocument();
  expect(office.queryByRole('button', { name: 'Rehab session' })).toBeNull();
  expect(storage.bytes()).toBe(before);
  office.unmount();

  const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  const rehab = await athlete.findByRole('button', { name: 'Rehab session' });
  expect(rehab).toBeEnabled();
  expect(athlete.getByRole('button', { name: 'Train player' })).toBeDisabled();
  storage.refuse(true);
  fireEvent.click(rehab);
  expect(await athlete.findByRole('alert')).toHaveTextContent('could not be saved');
  expect(storage.bytes()).toBe(before);
  storage.refuse(false);
  fireEvent.click(rehab);
  const receipt = 'Round 2 rehab cut recovery from 2 rounds to 1.';
  await athlete.findByText(receipt);
  expect(athlete.queryByRole('button', { name: 'Rehab session' })).toBeNull();
  const kept = JSON.parse(storage.bytes()) as NbaSharedSeason;
  expect(kept.revision).toBe(injured.revision + 1);
  expect(kept.trainedRound).toBe(2);
  expect(kept.trainingSessions).toBe(injured.trainingSessions + 1);
  expect(kept.games).toEqual(injured.games);
  expect(kept.results).toEqual(injured.results);
  expect(kept.league.teams[injured.team].players.find(row => row.id === injured.athleteId)).toEqual({ ...player, out: 1 });
  expect(storage.put).toHaveBeenCalledTimes(2);
  expect(storage.put.mock.calls[0][0]).toEqual(kept);
  athlete.unmount();

  const keptBytes = storage.bytes();
  const reopened = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  expect(await reopened.findByText(receipt)).toBeVisible();
  expect(reopened.queryByRole('button', { name: 'Rehab session' })).toBeNull();
  expect(storage.bytes()).toBe(keptBytes);
  reopened.unmount();
});

it('refuses stale, fabricated and erased rehab records and saves exact rehab history into the next season', async () => {
  const injured = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, seed: 26 }));
  const storage = storedWorld(injured);
  const original = storage.bytes();
  const command = { worldId: injured.id, season: injured.league.season, round: injured.league.round, role: 'career' } as const;
  const recover = vi.fn((world: NbaSharedSeason | null) => world && rehabNbaSharedAthlete(world, command));

  await expect(loadNbaSharedSeason()).resolves.toEqual(injured);
  expect(storage.bytes()).toBe(original);
  expect(injured).not.toHaveProperty('rehabSessions');
  const committed = (await commitNbaSharedSeason(injured, recover))!;
  const accepted = storage.bytes();
  expect(committed.rehabSessions).toEqual([{ athleteId: injured.athleteId, round: 2, from: 2, to: 1 }]);
  await expect(commitNbaSharedSeason(injured, recover)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  expect(recover).toHaveBeenCalledTimes(1);
  await expect(commitNbaSharedSeason(committed, recover)).resolves.toEqual(committed);
  await expect(commitNbaSharedSeason(committed, world => ({ ...world!, rehabSessions: undefined })))
    .rejects.toThrow('The rehab record must match the accepted athlete session.');
  expect(storage.bytes()).toBe(accepted);
  expect(storage.put).toHaveBeenCalledTimes(1);

  const complete = (await commitNbaSharedSeason(committed, world => advanceNbaSharedSeason(advanceNbaSharedSeason(world!, NBA_SHARED_ROUNDS))))!;
  const nextYear = (await commitNbaSharedSeason(complete, world => startNextNbaSharedSeason(world!)))!;
  expect(nextYear).not.toHaveProperty('rehabSessions');
  expect(nextYear.trainingSessions).toBe(0);
  expect(nextYear.seasonArchive![0].rehabSessions).toEqual(committed.rehabSessions);
  expect(nextYear.seasonArchive![0].results).toEqual(complete.results);
  const rolledBytes = storage.bytes();
  await expect(loadNbaSharedSeason()).resolves.toEqual(nextYear);
  expect(storage.bytes()).toBe(rolledBytes);
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  for (const role of ['career', 'front-office'] as const) {
    const view = render(createElement(MemoryRouter, null, createElement(Board, { role })));
    fireEvent.click(await view.findByRole('button', { name: 'Season archive' }));
    fireEvent.click(view.getByText('Rehab history', { exact: true }));
    expect(view.getByText('Round 2 rehab cut recovery from 2 rounds to 1.')).toBeVisible();
    expect(storage.bytes()).toBe(rolledBytes);
    view.unmount();
  }

  const fake = structuredClone(injured);
  fake.trainedRound = 2;
  fake.trainingSessions = 1;
  fake.rehabSessions = [{ athleteId: fake.athleteId, round: 2, from: 3, to: 2 }];
  const seeded = storedWorld(injured);
  await expect(commitNbaSharedSeason(injured, () => fake)).rejects.toThrow('The rehab record must match the accepted athlete session.');
  expect(seeded.put).not.toHaveBeenCalled();
  expect(seeded.bytes()).toBe(original);
});

it('ages players once during a linked rollover, including an expiring player signed from the new market', async () => {
  const finish = (world: NbaSharedSeason) => advanceNbaSharedSeason(advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
  const complete = finish(createNbaSharedSeason({ ...options, team: 'OKC', seed: 1956 }));
  const expiring = complete.league.teams.ATL.players.find(player => player.id === 'ATL-14')!;
  expect(expiring).toMatchObject({ age: 31, years: 1, ovr: 72 });
  const sibling = createNbaSharedSeason({ ...options, slot: 2 });
  const storage = storedWorld(complete, { 'slot-2': sibling });
  const completeBytes = storage.bytes();

  const office = await linkedRoutes('/nba-front-office?season=shared');
  fireEvent.click(await office.findByRole('button', { name: 'Draft a player' }));
  const prospectId = previewNbaSharedDraft(complete)!.prospects[0].id;
  fireEvent.change(office.getByRole('combobox', { name: 'Draft prospect' }), { target: { value: prospectId } });
  fireEvent.click(office.getByRole('button', { name: 'Draft and start next season' }));
  await office.findByText('2027 season');
  const opened = (await loadNbaSharedSeason())!;
  const archive = opened.seasonArchive![0];
  expect(archive.seasonAdvance?.payload).toMatchObject({ choice: 'manager-draft', nextSeason: 2027 });
  expect(archive.draft?.picks).toHaveLength(60);
  expect(JSON.stringify(archive.league)).toBe(JSON.stringify(complete.league));
  expect(JSON.stringify(archive.results)).toBe(JSON.stringify(complete.results));
  expect(JSON.stringify(complete)).toBe(completeBytes);
  expect(opened.league.teams.ATL.players.some(player => player.id === expiring.id)).toBe(false);
  const marketed = opened.league.freeAgents.find(player => player.id === expiring.id)!;
  expect(marketed).toMatchObject({ id: expiring.id, salary: nbaMinContract(opened.league.cap) });

  fireEvent.click(office.getByRole('button', { name: 'Free agents' }));
  fireEvent.change(office.getByRole('combobox', { name: 'Free agent' }), { target: { value: expiring.id } });
  fireEvent.click(office.getByRole('button', { name: 'Sign for one year' }));
  await office.findByText('Signed ' + expiring.name, { exact: false });
  const signed = (await loadNbaSharedSeason())!;
  expect(signed.openingSigning).toMatchObject({ playerId: expiring.id, salary: marketed.salary, years: 1 });
  expect(signed.league.freeAgents.some(player => player.id === expiring.id)).toBe(false);
  const contracted = signed.league.teams.OKC.players.find(player => player.id === expiring.id)!;
  expect(contracted).toMatchObject({ years: 1, age: marketed.age });
  expect(JSON.stringify(signed.seasonArchive)).toBe(JSON.stringify(opened.seasonArchive));
  const signedBytes = storage.bytes();
  office.unmount();

  const career = await linkedRoutes('/nba-my-career?season=shared');
  expect(await career.findByText('Signed ' + expiring.name, { exact: false })).toBeVisible();
  expect(storage.bytes()).toBe(signedBytes);
  expect(storage.bytes('slot-2')).toBe(JSON.stringify(sibling));
  expect(storage.put).toHaveBeenCalledTimes(2);
  career.unmount();

  const done = finish(signed);
  const following = startNextNbaSharedSeason(done);
  const listedBefore = done.league.freeAgents.find(player => player.id === 'OKC-6')!;
  const staysListed = following.league.freeAgents.find(player => player.id === listedBefore.id)!;
  expect(staysListed.age).toBe(listedBefore.age + 1);
  const continuing = done.league.teams.OKC.players.find(player => player.id === 'OKC-1')!;
  const staysRostered = following.league.teams.OKC.players.find(player => player.id === continuing.id)!;
  expect(staysRostered).toMatchObject({ age: continuing.age + 1, years: continuing.years - 1 });

  expect(marketed.age).toBe(expiring.age + 1);
});

it('commits one modeled minimum while over the cap, refusing a failed, stale or late offer', async () => {
  const opening = nextYearMarket();
  const storage = storedWorld(opening);
  const original = storage.bytes();
  const [first, second] = nbaSharedMinimumAgents(opening);
  const team = opening.league.teams[opening.team];
  const minimum = nbaMinContract(opening.league.cap);
  expect(first.salary).toBe(minimum);
  expect(second.id).not.toBe(first.id);
  expect(team.players).toHaveLength(NBA_ROSTER_MAX - 1);
  expect(nbaCapRoom(team, opening.league.cap)).toBeLessThan(0);
  const classicTeam = structuredClone(team), classicMarket = structuredClone(opening.league.freeAgents);
  expect(nbaSign(classicTeam, classicMarket, first.id, opening.league.cap)).toBe(false);
  expect(classicTeam).toEqual(team);
  expect(classicMarket).toEqual(opening.league.freeAgents);

  const receipt = signNbaSharedMinimum(opening, first.id).openingSigning;
  await expect(commitNbaSharedSeason(opening, current => ({ ...current!, openingSigning: receipt })))
    .rejects.toThrow('The signing must match the opening roster and market.');
  const { openingSigning: _receipt, ...unrecorded } = signNbaSharedMinimum(opening, first.id);
  expect(unrecorded.league.freeAgents).toHaveLength(opening.league.freeAgents.length - 1);
  await expect(commitNbaSharedSeason(opening, () => unrecorded)).rejects.toThrow(/Trade history/);
  const depleted = { ...opening, league: { ...opening.league, freeAgents: unrecorded.league.freeAgents } };
  await expect(commitNbaSharedSeason(opening, () => depleted)).rejects.toThrow(/Trade history/);
  expect(storage.put).not.toHaveBeenCalled();
  expect(storage.bytes()).toBe(original);

  storage.refuse(true);
  await expect(commitNbaSharedSeason(opening, current => signNbaSharedMinimum(current!, first.id))).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(storage.bytes()).toBe(original);
  storage.refuse(false);
  const saved = (await commitNbaSharedSeason(opening, current => signNbaSharedMinimum(current!, first.id)))!;
  const signed = saved.league.teams[opening.team];
  expect(saved.revision).toBe(opening.revision + 1);
  expect(saved.openingSigning).toEqual({ season: 2027, team: opening.team, playerId: first.id, name: first.name, position: first.pos, years: 1, salary: minimum });
  expect(signed.players).toEqual([...team.players, { ...first, years: 1 }]);
  expect(signed.rotation).toEqual(team.rotation);
  expect(signed.players).toHaveLength(NBA_ROSTER_MAX);
  expect(nbaCapUsed(signed)).toBeCloseTo(nbaCapUsed(team) + minimum, 8);
  expect(saved.league.freeAgents).toEqual(opening.league.freeAgents.filter(agent => agent.id !== first.id));
  expect(saved.league.schedule).toEqual(opening.league.schedule);
  expect(saved.league.stats).toEqual(opening.league.stats);
  expect(saved.results).toEqual(opening.results);
  expect(saved.games).toEqual(opening.games);
  expect(JSON.stringify(saved.seasonArchive)).toBe(JSON.stringify(opening.seasonArchive));
  expect(JSON.stringify(opening)).toBe(original);
  const committed = storage.bytes();
  const stale = vi.fn(current => signNbaSharedMinimum(current!, second.id));
  await expect(commitNbaSharedSeason(opening, stale)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  expect(stale).not.toHaveBeenCalled();
  await expect(commitNbaSharedSeason(saved, current => signNbaSharedMinimum(current!, first.id))).resolves.toEqual(saved);
  expect(storage.put).toHaveBeenCalledTimes(2);
  expect(storage.bytes()).toBe(committed);
  expect(await loadNbaSharedSeason()).toEqual(saved);

  const late = advanceNbaSharedSeason(opening);
  expect(late.results.length).toBeGreaterThan(0);
  expect(late.league.teams[opening.team].players).toHaveLength(NBA_ROSTER_MAX - 1);
  expect(signNbaSharedMinimum(late, second.id)).toBe(late);
});

it('refuses a full, duplicate, previously cut or higher-asking market candidate', () => {
  const full = nextYearMarket('BOS', 15);
  const min = nbaMinContract(full.league.cap);
  const validAsk = full.league.freeAgents.find(player => player.salary === min)!;
  expect(validAsk).toBeDefined();
  expect(full.league.teams.BOS.players).toHaveLength(NBA_ROSTER_MAX);
  expect(signNbaSharedMinimum(full, validAsk.id)).toBe(full);

  const opening = nextYearMarket();
  const [eligible] = nbaSharedMinimumAgents(opening);
  const higher = opening.league.freeAgents.find(player => player.salary > nbaMinContract(opening.league.cap))!;
  expect(signNbaSharedMinimum(opening, higher.id)).toBe(opening);
  const duplicate = structuredClone(opening);
  duplicate.league.freeAgents.push(eligible);
  expect(signNbaSharedMinimum(duplicate, eligible.id)).toBe(duplicate);
  duplicate.league.freeAgents.pop();
  duplicate.league.teams.BOS.players[0] = eligible;
  expect(signNbaSharedMinimum(duplicate, eligible.id)).toBe(duplicate);
  const released = structuredClone(opening);
  released.league.teams[opening.team].releasedThisSeason = [eligible.id];
  expect(signNbaSharedMinimum(released, eligible.id)).toBe(released);
});

it('keeps the accepted signing in its completed season beside the exact previous draft archive', async () => {
  const opening = nextYearMarket();
  const [player] = nbaSharedMinimumAgents(opening);
  const signed = signNbaSharedMinimum(opening, player.id);
  const storage = storedWorld(signed);
  const command = { worldId: signed.id, season: signed.league.season, round: 1, action: 'sim-regular-season', role: 'front-office' } as const;
  const regular = (await commitNbaSharedSeason(signed, world => world && advanceNbaSharedSeasonWithEvents(world, command)))!;
  const finished = (await commitNbaSharedSeason(regular, world => world &&
    advanceNbaSharedSeasonWithEvents(world, { ...command, round: world.league.round, action: 'play-postseason' })))!;
  const rolled = (await commitNbaSharedSeason(finished, current => startNextNbaSharedSeason(current!)))!;

  expect(rolled.openingSigning).toBeUndefined();
  expect(rolled.matchEvents).toBeUndefined();
  expect(rolled.seasonArchive?.at(-1)?.openingSigning).toEqual(signed.openingSigning);
  expect(rolled.seasonArchive?.at(-1)?.matchEvents).toEqual(finished.matchEvents);
  expect(JSON.stringify(rolled.seasonArchive?.[0])).toBe(JSON.stringify(opening.seasonArchive?.[0]));
  expect(rolled.seasonArchive?.[0]?.draft).toEqual(opening.seasonArchive?.[0]?.draft);
  expect(storage.put).toHaveBeenCalledTimes(3);
  expect(await loadNbaSharedSeason()).toEqual(rolled);
});

function updateFirst(rows: NbaSharedResult[], changes: Record<string, unknown>) {
  return [{ ...rows[0], ...changes }, ...rows.slice(1)];
}

describe('NBA Shared Season saved results', () => {
  it('writes only newly settled featured matches in the accepted transaction and keeps older save bytes', async () => {
    const prior = advanceNbaSharedSeason(createNbaSharedSeason(options), 2);
    const storage = storedWorld(prior);
    const before = storage.bytes();
    const command = { worldId: prior.id, season: 2026, round: 3, action: 'play-round', role: 'front-office' } as const;
    const turn = vi.fn((world: typeof prior | null) => world && advanceNbaSharedSeasonWithEvents(world, command));
    await expect(loadNbaSharedSeason()).resolves.toEqual(prior);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();

    storage.refuse(true);
    await expect(commitNbaSharedSeason(prior, turn)).rejects.toThrow('Storage quota exhausted');
    expect(storage.bytes()).toBe(before);
    storage.refuse(false);
    const landed = (await commitNbaSharedSeason(prior, turn))!;
    const { matchEvents, ...updated } = landed;
    expect(updated).toEqual({ ...advanceNbaSharedSeason(prior), revision: prior.revision + 1 });
    expect(matchEvents).toHaveLength(2);
    expect(matchEvents?.map(event => event.subject.id)).toEqual(landed.games.slice(prior.games.length).map(game => game.id));
    for (const event of matchEvents!) {
      const match = landed.results.find(row => row.id === event.subject.id)!;
      expect(event).toMatchObject({
        kind: 'MatchCompleted', version: 1, worldId: landed.id,
        id: `${landed.id}:nba-2026:match:${match.id}`,
        actor: { kind: 'front-office', id: `${landed.id}:front-office:BOS` },
        timestamp: { season: 2026, round: 3 },
        source: { adapter: 'nba-shared-season', edition: 'nba-2026', commandId: `${landed.id}:nba-2026:round-3:play-round`, action: 'play-round' },
        references: { homeClub: match.home, awayClub: match.away },
        payload: { id: match.id, stage: 'regular', round: 3, homeScore: match.homePoints, awayScore: match.awayPoints },
      });
      expect(event.timestamp).not.toHaveProperty('date');
      expect(event.payload).not.toHaveProperty('date');
    }
    const committedBytes = storage.bytes();
    const attempts = turn.mock.calls.length;
    await expect(commitNbaSharedSeason(prior, turn)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    expect(turn).toHaveBeenCalledTimes(attempts);
    await expect(commitNbaSharedSeason(landed, turn)).resolves.toEqual(landed);
    expect(storage.bytes()).toBe(committedBytes);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('preserves earlier match events and requires the settled rules version on each new receipt', async () => {
    const opening = createNbaSharedSeason(options);
    const command = { worldId: opening.id, season: 2026, round: 1, action: 'play-round', role: 'career' } as const;
    const initial = advanceNbaSharedSeasonWithEvents(opening, command);
    const earlier = initial.matchEvents!.map(event => {
      const source = { ...event.source };
      delete source.rulesetVersion;
      return { ...event, source };
    });
    const prior = { ...initial, matchEvents: earlier };
    const storage = storedWorld(prior);
    const before = storage.bytes();
    expect(await loadNbaSharedSeason()).toEqual(prior);
    expect(storage.bytes()).toBe(before);
    const next = advanceNbaSharedSeasonWithEvents(prior, { ...command, round: 2 });
    const fresh = next.matchEvents!.slice(earlier.length);
    expect(fresh.map(event => event.source.rulesetVersion)).toEqual(['nba-linked-2026-v1', 'nba-linked-2026-v1']);

    const unpinned = structuredClone(next);
    expect(Reflect.deleteProperty(unpinned.matchEvents!.at(-1)!.source, 'rulesetVersion')).toBe(true);
    await expect(commitNbaSharedSeason(prior, () => unpinned)).rejects.toThrow(/match events/i);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();
    const accepted = (await commitNbaSharedSeason(prior, () => next))!;
    expect(accepted.matchEvents!.slice(0, earlier.length)).toEqual(earlier);
    expect(accepted.results).toEqual(advanceNbaSharedSeason(prior).results);
    expect(await loadNbaSharedSeason()).toEqual(accepted);

    const wrong = structuredClone(accepted);
    wrong.matchEvents!.at(-1)!.source.rulesetVersion = 'championship-played-2026-v1';
    const damaged = storedWorld(wrong);
    const damagedBytes = damaged.bytes();
    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    expect(damaged.bytes()).toBe(damagedBytes);
    expect(damaged.put).not.toHaveBeenCalled();
  });

  it('matches batch and postseason scores and moves the exact event sequence into either rollover', async () => {
    const prior = advanceNbaSharedSeason(createNbaSharedSeason(options), 2);
    const storage = storedWorld(prior);
    const regularCommand = { worldId: prior.id, season: 2026, round: 3, action: 'sim-regular-season', role: 'career' } as const;
    const regular = (await commitNbaSharedSeason(prior, world => world && advanceNbaSharedSeasonWithEvents(world, regularCommand)))!;
    const { matchEvents: regularEvents, injuryEvents: regularInjuries, ...regularState } = regular;
    expect(regularState).toEqual({ ...advanceNbaSharedSeason(prior, NBA_SHARED_ROUNDS), revision: 1 });
    expect(regularInjuries).toMatchObject([{ timestamp: { season: 2026, round: 28 }, payload: { initialRecoveryRounds: 3 } }]);
    expect(regularEvents).toHaveLength(78);
    expect(new Set(regularEvents?.map(event => event.source.commandId))).toEqual(new Set([`${prior.id}:nba-2026:round-3:sim-regular-season`]));
    expect(regularEvents?.every(event => event.actor.kind === 'athlete' && event.actor.id === `${prior.id}:athlete:${prior.athleteId}`)).toBe(true);
    const rosterAthlete = regular.league.teams[regular.team].players.find(player => player.id === regular.athleteId)!;
    expect(nbaSharedAthleteProfile(regular.id, rosterAthlete).identity).toEqual({
      worldId: regularEvents?.[0].worldId, actorId: regularEvents?.[0].actor.id,
    });

    const playoffCommand = { ...regularCommand, round: 42, action: 'play-postseason', role: 'front-office' } as const;
    const complete = (await commitNbaSharedSeason(regular, world => world && advanceNbaSharedSeasonWithEvents(world, playoffCommand)))!;
    const { matchEvents: completeEvents, injuryEvents: completeInjuries, ...closedState } = complete;
    const pure = advanceNbaSharedSeason(regularState);
    expect(closedState).toEqual({ ...pure, revision: 2 });
    expect(completeInjuries).toEqual(regularInjuries);
    const playoffBoxes = pure.games.filter(game => game.stage === 'postseason');
    expect(playoffBoxes.length).toBeGreaterThan(0);
    expect(completeEvents?.slice(0, 78)).toEqual(regularEvents);
    expect(completeEvents?.slice(78).map(event => event.subject.id)).toEqual(playoffBoxes.map(game => game.id));
    expect(completeEvents?.slice(78).every(event => event.timestamp.round === 42 && event.source.action === 'play-postseason'
      && event.actor.kind === 'front-office')).toBe(true);

    const choice = previewNbaSharedDraft(complete)!.prospects[1].id;
    for (const selection of [undefined, choice]) {
      const copied = storedWorld(complete);
      const rolled = (await commitNbaSharedSeason(complete, world => world && startNextNbaSharedSeason(world, selection)))!;
      expect(rolled.matchEvents).toBeUndefined();
      expect(rolled.seasonArchive?.[0].matchEvents).toEqual(completeEvents);
      expect(rolled.seasonArchive?.[0].injuryEvents).toEqual(regularInjuries);
      expect(JSON.stringify(rolled.seasonArchive?.[0].results)).toBe(JSON.stringify(complete.results));
      const opened = (await loadNbaSharedSeason())!;
      expect(opened).toEqual(rolled);
      expect(copied.put).toHaveBeenCalledTimes(1);
      expect(advanceNbaSharedSeasonWithEvents(opened, regularCommand)).toBe(opened);
    }
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('refuses changes that backfill or erase events and leaves damaged score references untouched', async () => {
    const opening = createNbaSharedSeason(options);
    const prior = advanceNbaSharedSeason(opening);
    const firstCommand = { worldId: opening.id, season: 2026, round: 1, action: 'play-round', role: 'career' } as const;
    const manufactured = advanceNbaSharedSeasonWithEvents(opening, firstCommand).matchEvents!;
    const storage = storedWorld(prior);
    const before = storage.bytes();
    await expect(commitNbaSharedSeason(prior, world => world && ({ ...world, matchEvents: manufactured })))
      .rejects.toThrow('Match events must keep the saved history and match the newly settled fixtures.');
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();

    const landed = (await commitNbaSharedSeason(prior, world => world &&
      advanceNbaSharedSeasonWithEvents(world, { ...firstCommand, round: 2 })))!;
    const committed = storage.bytes();
    await expect(commitNbaSharedSeason(landed, world => world && ({ ...world, matchEvents: [] })))
      .rejects.toThrow('Match events must keep the saved history and match the newly settled fixtures.');
    expect(storage.bytes()).toBe(committed);
    expect(storage.put).toHaveBeenCalledTimes(1);

    const event = landed.matchEvents![0];
    const damaged = storedWorld({ ...landed, matchEvents: [{ ...event, payload: { ...event.payload, homeScore: event.payload.homeScore + 1 } }] });
    const damagedBytes = damaged.bytes();
    const failure = await loadNbaSharedSeason().then(() => '', (error: Error) => error.message);
    expect(failure).toBe(unreadable);
    expect(damaged.bytes()).toBe(damagedBytes);
    expect(damaged.put).not.toHaveBeenCalled();
  });

  it.each(['interior', 'tail'] as const)('refuses a stored event list with a missing %s fixture', async missing => {
    const legacy = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const command = { worldId: legacy.id, season: 2026, round: 2, action: 'play-round', role: 'career' } as const;
    const first = advanceNbaSharedSeasonWithEvents(legacy, command);
    const second = advanceNbaSharedSeasonWithEvents(first, { ...command, round: 3 });
    const events = second.matchEvents!;
    expect(events).toHaveLength(4);
    const index = missing === 'interior' ? 1 : events.length - 1;
    const storage = storedWorld({ ...second, matchEvents: events.filter((_, position) => position !== index) });
    const corrupt = storage.bytes();
    const failure = await loadNbaSharedSeason().then(() => '', (error: Error) => error.message);
    expect(failure).toBe(unreadable);
    expect(storage.bytes()).toBe(corrupt);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it.each(['empty', 'recorded'] as const)('refuses a raw scoring turn after the season opted in with %s events', async history => {
    const legacy = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const command = { worldId: legacy.id, season: 2026, round: 2, action: 'play-round', role: 'career' } as const;
    const prior = history === 'empty' ? { ...legacy, matchEvents: [] } : advanceNbaSharedSeasonWithEvents(legacy, command);
    const storage = storedWorld(prior);
    const before = storage.bytes();
    const expected = advanceNbaSharedSeason(prior);
    expect(expected.games).toHaveLength(prior.games.length + 2);
    const refusal = await commitNbaSharedSeason(prior, world => world && advanceNbaSharedSeason(world))
      .then(() => '', (error: Error) => error.message);
    expect(refusal).toBe(history === 'empty' ? 'Match events must keep the saved history and match the newly settled fixtures.' : unreadable);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();

    const accepted = (await commitNbaSharedSeason(prior, world => world &&
      advanceNbaSharedSeasonWithEvents(world, { ...command, round: world.league.round })))!;
    expect(accepted.results).toEqual(expected.results);
    expect(accepted.matchEvents).toHaveLength(prior.matchEvents!.length + 2);
    expect(storage.put).toHaveBeenCalledTimes(1);
  });

  it('records the role of each accepted turn from both shared NBA boards', async () => {
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const initial = createNbaSharedSeason(options);
    const storage = storedWorld(initial);
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Play next round' }));
    await screen.findByText(/^Round 2 of 41/);
    const front = (await loadNbaSharedSeason())!;
    expect(front.matchEvents?.map(event => event.actor.kind)).toEqual(['front-office', 'front-office']);
    office.unmount();
    const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Play next round' }));
    await screen.findByText(/^Round 3 of 41/);
    const played = (await loadNbaSharedSeason())!;
    expect(played.matchEvents?.map(event => event.actor.kind)).toEqual(['front-office', 'front-office', 'athlete', 'athlete']);
    expect(played.matchEvents?.slice(0, 2)).toEqual(front.matchEvents);
    expect(storage.put).toHaveBeenCalledTimes(2);
    athlete.unmount();
  });

  it.each([
    ['a repeated result ID', (rows: NbaSharedResult[]) => [...rows, rows[0]]],
    ['a second ID for the same fixture', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], id: 'r1-99' }]],
    ['a score string', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: '100' })],
    ['a tied score', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: 100, awayPoints: 100 })],
    ['an unknown club', (rows: NbaSharedResult[]) => updateFirst(rows, { home: 'FAKE' })],
    ['an unplayed regular round', (rows: NbaSharedResult[]) => updateFirst(rows, { round: 2, id: 'r2-1' })],
    ['a playoff result before the playoffs', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], stage: 'postseason', id: 'p1', round: 42 }]],
    ['a missing fixture from a completed round', (rows: NbaSharedResult[]) => rows.slice(1)],
  ] as const)('does not load or write over a season with %s', async (_, damaged) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld({ ...world, results: damaged(world.results) });
    const original = storage.bytes();
    const change = vi.fn(advanceNbaSharedSeason);

    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    await expect(commitNbaSharedSeason(world, change)).rejects.toThrow(unreadable);
    expect(change).not.toHaveBeenCalled();
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it('holds a completed bracket to its saved playoff scores before rollover', async () => {
    const ready = advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS);
    const { calendar: _calendar, ...earlier } = advanceNbaSharedSeason(ready);
    const original = storedWorld(earlier);
    expect(earlier.phase).toBe('complete');
    expect(earlier.results.some(result => result.stage === 'postseason')).toBe(true);
    await expect(loadNbaSharedSeason()).resolves.toEqual(earlier);
    expect(original.bytes()).toBe(JSON.stringify(earlier));
    expect(original.put).not.toHaveBeenCalled();

    const final = earlier.postseason.at(-1)!;
    const losingFinalist = final.winner === final.home ? final.away : final.home;
    expect(losingFinalist).not.toBe(earlier.champion);
    const damaged = [
      { ...earlier, champion: losingFinalist },
      { ...earlier, postseason: [...earlier.postseason.slice(0, -1), { ...final, winner: losingFinalist }] },
      { ...earlier, postseason: [...earlier.postseason.slice(0, -1), { ...final, homeWins: final.homeWins + 1 }] },
      { ...earlier, postseason: earlier.postseason.slice(0, -1) },
      { ...earlier, league: { ...earlier.league, champions: [] } },
    ];
    for (const world of damaged) {
      const storage = storedWorld(world);
      const bytes = storage.bytes();
      expect(bytes).not.toBe(original.bytes());
      const rollover = vi.fn(startNextNbaSharedSeason);
      await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
      await expect(commitNbaSharedSeason(world, current => current && rollover(current))).rejects.toThrow(unreadable);
      expect(rollover).not.toHaveBeenCalled();
      expect(storage.put).not.toHaveBeenCalled();
      expect(storage.bytes()).toBe(bytes);
    }
  });

  it.each([
    ['a table total', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, league: {
        ...world.league, teams: { ...world.league.teams, BOS: { ...world.league.teams.BOS, wins: world.league.teams.BOS.wins + 1 } },
      },
    })],
    ['a premature postseason', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, phase: 'postseason' })],
    ['a different featured-box score', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, games: world.games.map((game, index) => index > 0 ? game : ({
        ...game, box: { ...game.box, home: { ...game.box.home, pts: game.box.home.pts + 1 } },
      })),
    })],
    ['a missing featured box', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, games: world.games.slice(1) })],
  ] as const)('preserves the saved bytes when %s contradicts the results', async (_, makeInvalid) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(makeInvalid(world));
    const original = storage.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it('rejects a bad result before committing the new revision', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(world);
    const original = storage.bytes();

    await expect(commitNbaSharedSeason(world, current => current && ({
      ...current,
      results: [{ ...current.results[0], awayPoints: -1 }, ...current.results.slice(1)],
    }))).rejects.toThrow(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
    await expect(loadNbaSharedSeason()).resolves.toEqual(world);
  });

  it('keeps the same eligibility delay on a settled fixture and its featured report', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const first = world.games[0];
    const delay = { recoveryRounds: 1, required: 8, clubs: [{ team: first.box.home.team, available: 7 }] } as const;
    const delayedWorld = {
      ...world,
      results: world.results.map(result => result.id === first.id ? { ...result, availabilityDelay: delay } : result),
      games: [{ ...first, availabilityDelay: delay }, ...world.games.slice(1)],
    };
    const intact = storedWorld(delayedWorld);
    await expect(loadNbaSharedSeason()).resolves.toEqual(delayedWorld);
    expect(intact.put).not.toHaveBeenCalled();

    const damaged = storedWorld({
      ...delayedWorld,
      games: [{ ...first, availabilityDelay: { ...delay, recoveryRounds: 2 } }, ...world.games.slice(1)],
    });
    const original = damaged.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(damaged.put).not.toHaveBeenCalled();
    expect(damaged.bytes()).toBe(original);
  });

  it('loads opening, regular-season and playoff version 1 saves without rewriting them', async () => {
    const { calendar: _calendar, ...opening } = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    await expect(loadNbaSharedSeason()).resolves.toEqual(opening);
    expect(storage.put).not.toHaveBeenCalled();

    const regular = await commitNbaSharedSeason(opening, world => world && advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
    const regularBytes = storage.bytes();
    expect(regular).toMatchObject({ phase: 'postseason', revision: 1 });
    expect(regular?.results).toHaveLength(1230);
    await expect(loadNbaSharedSeason()).resolves.toEqual(regular);
    expect(storage.bytes()).toBe(regularBytes);

    const complete = await commitNbaSharedSeason(regular, world => world && advanceNbaSharedSeason(world));
    const completeBytes = storage.bytes();
    expect(complete).toMatchObject({ phase: 'complete', revision: 2 });
    expect(complete?.results.some(row => row.stage === 'postseason')).toBe(true);
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(completeBytes);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('previews a dated advance in Front office and reopens its saved cursor in Player career', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    const windows = nbaSharedRoundWindows(opening);
    const target = windows[6];
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    const openingCursor = await office.findByText(/^Simulated round dates/, { selector: '[data-shared-calendar-cursor]' });
    expect(openingCursor).toHaveTextContent('2026-10-20 to 2026-10-24');
    fireEvent.click(office.getByRole('button', { name: 'Schedule and results' }));
    const panel = office.getByRole('region', { name: 'Calendar advance' });
    const upcoming = office.getByRole('list', { name: 'Remaining fixtures' });
    expect(within(upcoming).getAllByText(windows[0].end)).toHaveLength(2);
    fireEvent.change(within(panel).getByRole('combobox'), { target: { value: target.end } });
    expect(panel).toHaveTextContent(`Play rounds 1 to 7 through ${target.end}. This covers 14 games for Boston Celtics.`);
    expect(storage.put).not.toHaveBeenCalled();

    fireEvent.click(within(panel).getByRole('button', { name: 'Sim to date' }));
    await waitFor(() => {
      expect(office.container.querySelector('[data-shared-calendar-preview]'))
        .toHaveTextContent(`Play round 8 through ${windows[7].end}`);
    });
    expect(storage.put).toHaveBeenCalledTimes(2);
    const committed = await loadNbaSharedSeason();
    expect(committed).toMatchObject({ revision: 2, league: { round: 8 }, calendar: opening.calendar });
    expect(committed?.results).toEqual(advanceNbaSharedSeason(opening, 7).results);
    const bytes = storage.bytes();
    office.unmount();

    const career = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    const savedCursor = await career.findByText(/^Simulated round dates/, { selector: '[data-shared-calendar-cursor]' });
    expect(savedCursor).toHaveTextContent(`${windows[7].start} to ${windows[7].end}`);
    expect(storage.bytes()).toBe(bytes);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('reopens a paused date advance in the other role and retries a refused batch through its original date', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    const target = nbaSharedRoundWindows(opening)[11];
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    fireEvent.click(await office.findByRole('button', { name: 'Schedule and results' }));
    const panel = office.getByRole('region', { name: 'Calendar advance' });
    fireEvent.change(within(panel).getByRole('combobox'), { target: { value: target.end } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Sim to date' }));
    fireEvent.click(office.getByRole('button', { name: 'Pause after this batch' }));
    await waitFor(() => expect(office.queryByRole('button', { name: 'Pause after this batch' })).toBeNull());
    const paused = (await loadNbaSharedSeason())!;
    expect(paused.league.round).toBe(6);
    expect(paused.results).toHaveLength(150);
    expect(paused.dateAdvance).toEqual(planNbaSharedDateAdvance(opening, target.end));
    expect(storage.put).toHaveBeenCalledTimes(1);
    const pausedBytes = storage.bytes();
    office.unmount();

    const career = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    fireEvent.click(await career.findByRole('button', { name: 'Schedule and results' }));
    const reopened = career.getByRole('region', { name: 'Calendar advance' });
    expect(within(reopened).getByRole('button', { name: 'Resume to date' })).toBeEnabled();
    expect(within(reopened).getByRole('combobox')).toHaveValue(target.end);
    expect(within(reopened).getByRole('combobox')).toBeDisabled();
    expect(storage.bytes()).toBe(pausedBytes);
    expect(storage.put).toHaveBeenCalledTimes(1);

    storage.refuse(true);
    fireEvent.click(within(reopened).getByRole('button', { name: 'Resume to date' }));
    await career.findByRole('alert');
    expect(storage.bytes()).toBe(pausedBytes);
    expect(storage.put).toHaveBeenCalledTimes(2);

    storage.refuse(false);
    fireEvent.click(await career.findByRole('button', { name: 'Resume to date' }));
    await waitFor(() => expect(career.container.querySelector('[data-shared-calendar-preview]')).toHaveTextContent('Play round 13'));
    const complete = (await loadNbaSharedSeason())!;
    expect(complete.league.round).toBe(13);
    expect(complete.results).toEqual(advanceNbaSharedSeason(opening, 12).results);
    expect(complete.matchEvents?.slice(0, 10).every(event => event.actor.kind === 'front-office')).toBe(true);
    expect(complete.matchEvents?.slice(10).every(event => event.actor.kind === 'athlete')).toBe(true);
    expect(complete).not.toHaveProperty('dateAdvance');
    expect(storage.put).toHaveBeenCalledTimes(4);
  });

  it('keeps the saved boundary through a different role’s turn and cancels without changing the checkpoint', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    const windows = nbaSharedRoundWindows(opening);
    const original = planNbaSharedDateAdvance(opening, windows[11].end)!;
    const different = planNbaSharedDateAdvance(opening, windows[17].end)!;
    const paused = (await commitNbaSharedSeason(opening, world => world && advanceNbaSharedDateBatch(world, original, 'front-office')))!;
    const held = storage.bytes();
    expect(planNbaSharedDateAdvance(paused, different.throughDate)).toBeUndefined();
    expect(advanceNbaSharedDateBatch(paused, different, 'career')).toBe(paused);
    await expect(commitNbaSharedSeason(paused, world => ({ ...world!, dateAdvance: different })))
      .rejects.toThrow('The paused date advance must match the saved checkpoint.');
    expect(storage.bytes()).toBe(held);
    expect(storage.put).toHaveBeenCalledTimes(1);

    const played = (await commitNbaSharedSeason(paused, world => world && advanceNbaSharedSeasonWithEvents(world, {
      worldId: world.id, season: world.league.season, round: world.league.round, role: 'career', action: 'play-round',
    })))!;
    expect(played.league.round).toBe(7);
    expect(played.dateAdvance).toEqual(original);
    await expect(commitNbaSharedSeason(paused, world => world && cancelNbaSharedDateAdvance(world, original.id)))
      .rejects.toBeInstanceOf(NbaSharedSeasonConflict);

    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    expect(await office.findByText(/^Date advance paused after round 6/)).toHaveTextContent(original.throughDate);
    fireEvent.click(office.getByRole('button', { name: 'Schedule and results' }));
    fireEvent.click(office.getByRole('button', { name: 'Cancel date advance' }));
    await waitFor(() => expect(office.getByRole('button', { name: 'Sim to date' })).toBeEnabled());
    const { dateAdvance: _original, ...unchanged } = played;
    const cancelled = { ...unchanged, revision: played.revision + 1 };
    expect(await loadNbaSharedSeason()).toEqual(cancelled);
    expect(storage.bytes()).toBe(JSON.stringify(cancelled));
    expect(storage.put).toHaveBeenCalledTimes(3);
  });

  it('rejects a detached date job and lets a normal turn clear it at the exact target', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    const throughDate = nbaSharedRoundWindows(opening)[5].end;
    const job = planNbaSharedDateAdvance(opening, throughDate)!;
    await expect(commitNbaSharedSeason(opening, world => ({ ...world!, dateAdvance: job }))).rejects.toThrow(unreadable);
    storage.refuse(true);
    await expect(commitNbaSharedSeason(opening, world => world && advanceNbaSharedDateBatch(world, job, 'career')))
      .rejects.toThrow('Storage quota exhausted');
    expect(storage.bytes()).toBe(JSON.stringify(opening));
    storage.refuse(false);
    const paused = (await commitNbaSharedSeason(opening, world => world && advanceNbaSharedDateBatch(world, job, 'career')))!;
    expect(paused.dateAdvance).toEqual(job);
    expect(paused.league.round).toBe(6);
    const stepped = (await commitNbaSharedSeason(paused, world => world && advanceNbaSharedSeasonWithEvents(world, {
      worldId: world.id, season: world.league.season, round: world.league.round, role: 'front-office', action: 'play-round',
    })))!;
    expect(stepped.league.round).toBe(7);
    expect(stepped).not.toHaveProperty('dateAdvance');
    expect(stepped.results).toEqual(advanceNbaSharedSeason(opening, 6).results);
    const regular = (await commitNbaSharedSeason(stepped, world => world && advanceNbaSharedSeasonWithEvents(world, {
      worldId: world.id, season: world.league.season, round: world.league.round, role: 'front-office', action: 'sim-regular-season',
    })))!;
    const finished = (await commitNbaSharedSeason(regular, world => world && advanceNbaSharedSeasonWithEvents(world, {
      worldId: world.id, season: world.league.season, round: world.league.round, role: 'career', action: 'play-postseason',
    })))!;
    const offseason = (await commitNbaSharedSeason(finished, world => world && startNextNbaSharedSeason(world)))!;
    expect(offseason).not.toHaveProperty('dateAdvance');
    expect(offseason.seasonArchive![0]).not.toHaveProperty('dateAdvance');
    expect(offseason.seasonArchive![0].results).toEqual(finished.results);
    const disconnected = { ...paused, dateAdvance: { ...job, worldId: 'another-world' } };
    const corrupted = storedWorld(disconnected);
    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    expect(corrupted.bytes()).toBe(JSON.stringify(disconnected));
    expect(corrupted.put).not.toHaveBeenCalled();
  });

  it('requires the pinned opening calendar when committing a new shared world', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(undefined);
    const error = 'The shared season calendar must stay pinned to its edition.';
    await expect(commitNbaSharedSeason(null, () => ({ ...opening, calendar: undefined }))).rejects.toThrow(error);
    await expect(commitNbaSharedSeason(null, () => ({
      ...opening, calendar: { ...opening.calendar!, regularStart: '2026-10-19' },
    }))).rejects.toThrow(error);
    expect(storage.put).not.toHaveBeenCalled();
    await expect(loadNbaSharedSeason()).resolves.toBeNull();

    await expect(commitNbaSharedSeason(null, () => opening)).resolves.toEqual(opening);
    expect(storage.put).toHaveBeenCalledTimes(1);
    expect(storage.bytes()).toBe(JSON.stringify(opening));
  });

  it('leaves a legacy calendar absent until rollover and retains the exact pinned edition thereafter', async () => {
    const { calendar: _calendar, ...legacy } = createNbaSharedSeason(options);
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(legacy, NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(before);
    const next = (await commitNbaSharedSeason(complete, world => world && startNextNbaSharedSeason(world)))!;
    expect(next.calendar).toEqual({
      version: 2, regularStart: '2027-10-20', regularEnd: '2028-04-11', tradeDeadline: '2028-02-11',
      postseason: { start: '2028-04-13', end: '2028-06-25' },
    });
    expect(next.seasonArchive?.[0].calendar).toBeUndefined();
    expect(next.seasonArchive?.[0].results).toEqual(complete.results);
    const bytes = storage.bytes();
    await expect(commitNbaSharedSeason(next, world => world && ({ ...world, calendar: undefined })))
      .rejects.toThrow('The shared season calendar must stay pinned to its edition.');
    await expect(commitNbaSharedSeason(next, world => world && ({
      ...world, calendar: { ...next.calendar!, regularEnd: '2028-04-12' },
    }))).rejects.toThrow('The shared season calendar must stay pinned to its edition.');
    expect(storage.bytes()).toBe(bytes);
    expect(storage.put).toHaveBeenCalledTimes(1);

    const finished = advanceNbaSharedSeason(advanceNbaSharedSeason(next, NBA_SHARED_ROUNDS));
    const nextYear = startNextNbaSharedSeason(finished);
    expect(nextYear.seasonArchive?.[1].calendar).toEqual(next.calendar);
    const damaged = { ...nextYear, seasonArchive: [
      nextYear.seasonArchive![0], { ...nextYear.seasonArchive![1], calendar: { ...next.calendar!, regularEnd: '2028-04-31' } },
    ] };
    const damagedStorage = storedWorld(damaged);
    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    expect(damagedStorage.bytes()).toBe(JSON.stringify(damaged));
    expect(damagedStorage.put).not.toHaveBeenCalled();
  });

  it('commits one exact complete archive with the next edition and rejects lost or stale history', async () => {
    const complete = { ...advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS)), revision: 42 };
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const rollover = (world: typeof complete | null) => world && startNextNbaSharedSeason(world);
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();

    const refused = await commitNbaSharedSeason(complete, world => {
      const next = rollover(world)!;
      return { ...next, seasonArchive: [] };
    }).then(() => '', (error: Error) => error.message);
    expect(refused).toBe('The previous shared season must be archived before advancing.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);

    const next = (await commitNbaSharedSeason(complete, rollover))!;
    const saved = storage.bytes();
    expect(next).toMatchObject({ id: complete.id, revision: 43, league: { season: 2027, round: 1 }, phase: 'regular' });
    expect(next.seasonArchive).toHaveLength(1);
    expect(JSON.stringify(next.seasonArchive![0].results)).toBe(JSON.stringify(complete.results));
    expect(JSON.stringify(next.seasonArchive![0].games)).toBe(JSON.stringify(complete.games));
    expect(JSON.stringify(next.seasonArchive![0].league.stats)).toBe(JSON.stringify(complete.league.stats));
    await expect(loadNbaSharedSeason()).resolves.toEqual(next);
    await expect(commitNbaSharedSeason(complete, rollover)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).toHaveBeenCalledTimes(1);

    const turned = (await commitNbaSharedSeason(next, world => world && advanceNbaSharedSeason(world)))!;
    expect(turned.seasonArchive).toEqual(next.seasonArchive);
    expect(turned.results).toHaveLength(30);
    await expect(loadNbaSharedSeason()).resolves.toEqual(turned);

    const yearTwo = (await commitNbaSharedSeason(turned, world => world &&
      advanceNbaSharedSeason(advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS))))!;
    expect(yearTwo.results.filter(game => game.stage === 'regular')).toHaveLength(1230);
    expect(yearTwo.phase).toBe('complete');
    const yearThree = (await commitNbaSharedSeason(yearTwo, rollover))!;
    expect(yearThree.league.season).toBe(2028);
    expect(yearThree.seasonArchive?.map(archive => archive.league.season)).toEqual([2026, 2027]);
    expect(yearThree.seasonArchive?.[0]).toEqual(next.seasonArchive?.[0]);
    expect(yearThree.seasonArchive?.[1].results).toEqual(yearTwo.results);
    await expect(loadNbaSharedSeason()).resolves.toEqual(yearThree);
    expect(storage.put).toHaveBeenCalledTimes(4);
  });

  it('refuses a damaged archive while keeping the full saved record on the device', async () => {
    const end = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const next = startNextNbaSharedSeason(end);
    const archived = next.seasonArchive![0];
    const final = archived.results.at(-1)!;
    for (const invalid of [
      { ...archived, results: archived.results.slice(1) },
      { ...archived, postseason: archived.postseason.slice(0, -1) },
      { ...archived, results: [...archived.results.slice(0, -1), { ...final, homePoints: final.awayPoints, awayPoints: final.homePoints }] },
    ]) {
      const storage = storedWorld({ ...next, seasonArchive: [invalid] });
      const saved = storage.bytes();
      const failure = await loadNbaSharedSeason().then(() => '', (error: Error) => error.message);
      expect(failure).toBe(unreadable);
      expect(storage.bytes()).toBe(saved);
      expect(storage.put).not.toHaveBeenCalled();
    }
  });

  it('retains the older club-only history bytes without treating them as a league archive', async () => {
    const end = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const { seasonArchive: [archive] = [], ...active } = startNextNbaSharedSeason(end);
    const history = [{
      season: archive.league.season, champion: archive.champion,
      wins: archive.league.teams[archive.team].wins, losses: archive.league.teams[archive.team].losses,
      games: archive.games, postseason: archive.postseason,
    }];
    const prototype = { ...active, history };
    const storage = storedWorld(prototype);
    const saved = storage.bytes();
    await expect(loadNbaSharedSeason()).resolves.toEqual(prototype);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('refuses a missing rookie, quota failure and stale revision without losing a completed draft source', async () => {
    const complete = { ...advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS)), revision: 12 };
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const choice = previewNbaSharedDraft(complete)!.prospects[1];
    const draft = (world: typeof complete | null) => world && startNextNbaSharedSeason(world, choice.id);

    await expect(commitNbaSharedSeason(complete, world => world && startNextNbaSharedSeason(world, 'gone'))).resolves.toEqual(complete);
    const missing = await commitNbaSharedSeason(complete, world => {
      const next = draft(world)!;
      const pick = next.seasonArchive![0].draft!.picks[0];
      const club = next.league.teams[pick.team];
      club.players = club.players.filter(player => player.id !== pick.playerId);
      club.players.push(next.league.freeAgents.pop()!);
      return next;
    }).then(() => '', (error: Error) => error.message);
    expect(missing).toBe('The previous shared season must be archived before advancing.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);

    storage.put.mockImplementationOnce(() => { throw new DOMException('Disk full', 'QuotaExceededError'); });
    await expect(commitNbaSharedSeason(complete, draft)).rejects.toThrow('Disk full');
    expect(storage.bytes()).toBe(before);
    const committed = (await commitNbaSharedSeason(complete, draft))!;
    const saved = storage.bytes();
    expect(committed).toMatchObject({ revision: 13, id: complete.id, league: { season: 2027, round: 1 } });
    const archive = committed.seasonArchive![0];
    expect(JSON.stringify(archive.results)).toBe(JSON.stringify(complete.results));
    expect(JSON.stringify(archive.postseason)).toBe(JSON.stringify(complete.postseason));
    expect(archive.draft?.picks.find(pick => pick.selectedBy === 'manager')?.playerId).toBe(choice.id);
    await expect(commitNbaSharedSeason(complete, draft)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).toHaveBeenCalledTimes(2);
    await expect(loadNbaSharedSeason()).resolves.toEqual(committed);
  });

  it('lets Front office pick once and shares the saved read-only draft in Player career', async () => {
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const choice = previewNbaSharedDraft(complete)!.prospects[1];
    const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    await screen.findByRole('button', { name: 'Start next season' });
    expect(screen.queryByRole('button', { name: 'Draft a player' })).toBeNull();
    athlete.unmount();

    const manager = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Draft a player' }));
    expect(screen.getByText('Next simulated opening')).toHaveTextContent('Next simulated opening 2027-10-20');
    const picker = screen.getByLabelText('Draft prospect');
    fireEvent.change(picker, { target: { value: choice.id } });
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Draft and start next season' }));
    await screen.findByText('2027 season');
    const saved = storage.bytes();
    expect((await loadNbaSharedSeason())?.seasonArchive?.[0].seasonAdvance).toMatchObject({
      actor: { kind: 'front-office', id: `${complete.id}:front-office:${complete.team}` },
      payload: { choice: 'manager-draft', nextSeason: 2027, nextOpening: '2027-10-20' },
    });

    function checkDraft() {
      fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
      fireEvent.click(screen.getByText('Draft results'));
      const picks = within(screen.getByRole('list', { name: 'Draft picks' }));
      expect(picks.getAllByRole('listitem')).toHaveLength(60);
      expect(picks.getByText(`${choice.name} · ${choice.position} · Your pick`)).toBeVisible();
      expect(storage.bytes()).toBe(saved);
    }

    checkDraft();
    manager.unmount();
    render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    await screen.findByText('2027 season');
    checkDraft();
    expect(screen.queryByLabelText('Draft prospect')).toBeNull();
    expect(storage.put).toHaveBeenCalledTimes(1);
  });

  it('retries an explicit staff draft without losing either world and archives two editions in both roles', async () => {
    const defaultWorld = createNbaSharedSeason(options);
    const opening = createNbaSharedSeason({ ...options, slot: 2 });
    const finish = (world: NbaSharedSeason) => advanceNbaSharedSeason(advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
    const complete = finish(opening);
    const storage = storedWorld(defaultWorld, { 'slot-2': complete });
    const before = storage.bytes('slot-2');
    const sibling = storage.bytes();
    const expected = delegateNbaSharedDraft(complete)!.receipt;
    const label = 'Staff draft and start next season';
    const career = await linkedRoutes('/nba-my-career?season=shared&slot=2');
    const staff = await career.findByRole('button', { name: label });
    expect(career.getByRole('button', { name: 'Start next season' })).toBeEnabled();
    expect(career.queryByRole('button', { name: 'Draft a player' })).toBeNull();
    expect(storage.put).not.toHaveBeenCalled();
    storage.refuse(true);
    fireEvent.click(staff);
    expect(await career.findByRole('alert')).toHaveTextContent('The change could not be saved');
    expect(storage.bytes('slot-2')).toBe(before);
    expect(storage.bytes()).toBe(sibling);
    storage.refuse(false);
    fireEvent.click(staff);
    await career.findByText('2027 season');
    const next = (await loadNbaSharedSeason(2))!;
    expect(next.revision).toBe(complete.revision + 1);
    expect(next.seasonArchive?.[0].draft).toEqual(expected);
    expect(next.seasonArchive?.[0].results).toEqual(complete.results);
    expect(career.queryByRole('button', { name: label })).toBeNull();
    career.unmount();

    const completedNext = (await commitNbaSharedSeason(next, world => world && finish(world), 2))!;
    const expectedSecond = delegateNbaSharedDraft(completedNext)!.receipt;
    const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
    fireEvent.click(await office.findByRole('button', { name: 'Draft a player' }));
    expect(office.getByLabelText('Draft prospect')).toBeVisible();
    fireEvent.click(office.getByRole('button', { name: 'Back to season' }));
    fireEvent.click(office.getByRole('button', { name: label }));
    await office.findByText('2028 season');
    const rolled = (await loadNbaSharedSeason(2))!;
    expect(rolled.seasonArchive?.map(record => record.draft)).toEqual([expected, expectedSecond]);
    expect(rolled.seasonArchive?.map(record => record.seasonAdvance)).toMatchObject([
      { actor: { kind: 'athlete' }, payload: { choice: 'staff-draft', nextSeason: 2027, nextOpening: '2027-10-20' } },
      { actor: { kind: 'front-office' }, payload: { choice: 'staff-draft', nextSeason: 2028, nextOpening: '2028-10-20' } },
    ]);
    expect(rolled.seasonArchive?.[0]).toEqual(next.seasonArchive?.[0]);
    expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-2', 'slot-2', 'slot-2']);
    const saved = storage.bytes('slot-2');

    function checkArchive() {
      fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
      fireEvent.click(screen.getByText('Draft results'));
      const picks = within(screen.getByRole('list', { name: 'Draft picks' }));
      for (const [index, receipt] of [expectedSecond, expected].entries()) {
        if (index === 1) fireEvent.change(screen.getByLabelText('Archived season'), { target: { value: '2026' } });
        expect(screen.getByText(`${receipt.year} draft`)).toBeVisible();
        expect(picks.getAllByRole('listitem')).toHaveLength(60);
        expect(picks.getAllByText(/· Staff pick$/)).toHaveLength(2);
      }
    }
    checkArchive();
    office.unmount();
    const reopened = await linkedRoutes('/nba-my-career?season=shared&slot=2');
    await reopened.findByText('2028 season');
    checkArchive();
    expect(storage.put).toHaveBeenCalledTimes(4);
    expect(storage.bytes('slot-2')).toBe(saved);
    expect(storage.bytes()).toBe(sibling);
  });

  it('rejects an otherwise legal manual draft relabelled as a staff decision before writing', async () => {
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const staff = delegateNbaSharedDraft(complete)!;
    const staffFirst = staff.receipt.picks.find(pick => pick.team === complete.team && pick.round === 1)!;
    const choice = previewNbaSharedDraft(complete)!.prospects.find(prospect => prospect.id !== staffFirst.playerId)!;
    const manual = startNextNbaSharedSeason(complete, choice.id);
    const forged = structuredClone(manual);
    const receipt = forged.seasonArchive![0].draft!;
    receipt.source = 'staff';
    receipt.picks.find(pick => pick.selectedBy === 'manager')!.selectedBy = 'staff';
    expect(receipt.picks.filter(pick => pick.selectedBy === 'staff')).toHaveLength(2);
    expect(receipt.picks.find(pick => pick.team === complete.team && pick.round === 1)?.playerId).toBe(choice.id);
    await expect(commitNbaSharedSeason(complete, () => forged)).rejects.toThrow('The previous shared season must be archived before advancing.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);
  });

  it('commits the rollover from Player career and lets both roles review every archived league round', async () => {
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const savedAthlete = (world: NbaSharedSeason) => world.league.teams[world.team].players.find(player => player.id === world.athleteId)!;
    function checkProfile(world: NbaSharedSeason) {
      const { name, pos, age, ovr, out } = savedAthlete(world);
      expect(screen.getByText(`${name} · ${pos} · ${ovr} OVR · Age ${age}${out > 0 ? ' · Injured' : ''}`)).toBeVisible();
    }

    const officeBefore = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    await screen.findByText('2026 season');
    checkProfile(complete);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();
    officeBefore.unmount();

    const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    const nextSeason = await screen.findByRole('button', { name: 'Start next season' });
    checkProfile(complete);
    expect(storage.bytes()).toBe(before);
    fireEvent.click(nextSeason);
    await screen.findByText('2027 season');
    const saved = storage.bytes();
    const next = JSON.parse(saved) as NbaSharedSeason;
    expect(savedAthlete(next).age).toBe(savedAthlete(complete).age + 1);
    expect(nbaSharedAthleteProfile(next.id, savedAthlete(next)).identity).toEqual(
      nbaSharedAthleteProfile(complete.id, savedAthlete(complete)).identity,
    );
    checkProfile(next);
    const leagueScore = (result: NbaSharedResult) => `${result.away} ${result.awayPoints}, ${result.home} ${result.homePoints}`;
    const openingScore = complete.results.find(result => result.round === 1 && result.home !== complete.team && result.away !== complete.team)!;
    const finalScore = complete.results.at(-1)!;

    function checkArchive() {
      fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
      expect(screen.getByLabelText('Archived season')).toHaveValue('2026');
      const games = screen.getByLabelText('Completed games');
      expect(within(games).getAllByRole('option')).toHaveLength(complete.games.length);
      fireEvent.change(games, { target: { value: complete.games[0].id } });
      expect(screen.getByText(leagueScore(complete.results.find(game => game.id === complete.games[0].id)!), { selector: 'p' })).toBeVisible();
      fireEvent.click(screen.getByText('League scores'));
      const results = within(screen.getByRole('list', { name: 'League results' }));
      expect(results.getAllByRole('listitem')).toHaveLength(30);
      expect(results.getByText(leagueScore(openingScore))).toBeVisible();
      fireEvent.change(screen.getByLabelText('League round'), { target: { value: String(NBA_SHARED_ROUNDS + 1) } });
      expect(results.getAllByRole('listitem')).toHaveLength(complete.results.filter(game => game.stage === 'postseason').length);
      expect(results.getByText(leagueScore(finalScore))).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Play next round' })).toBeNull();
      expect(storage.bytes()).toBe(saved);
    }

    checkArchive();
    athlete.unmount();
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    await screen.findByText('2027 season');
    checkProfile(next);
    checkArchive();
    office.unmount();
    expect(storage.put).toHaveBeenCalledTimes(1);
  });

  it('previews the next simulated opening and saves one role-attributed rollover after a refused write', async () => {
    const opening = createNbaSharedSeason({ ...options, slot: 2 });
    const completed = advanceNbaSharedSeason(advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS));
    const storage = storedWorld(createNbaSharedSeason(options), { 'slot-2': completed });
    const before = storage.bytes('slot-2');
    const sibling = storage.bytes();
    const career = await linkedRoutes('/nba-my-career?season=shared&slot=2');
    expect(await career.findByText('Next simulated opening')).toHaveTextContent('Next simulated opening 2027-10-20');
    expect(storage.put).not.toHaveBeenCalled();
    const rollover = career.getByRole('button', { name: 'Start next season' });
    storage.refuse(true);
    fireEvent.click(rollover);
    expect(await career.findByRole('alert')).toHaveTextContent('The change could not be saved');
    expect(storage.bytes('slot-2')).toBe(before);
    expect(storage.bytes()).toBe(sibling);
    storage.refuse(false);
    fireEvent.click(rollover);
    await career.findByText('2027 season');
    const saved = (await loadNbaSharedSeason(2))!;
    const receipt = saved.seasonArchive?.[0].seasonAdvance;
    expect(receipt).toMatchObject({
      kind: 'SeasonAdvanced', version: 1, worldId: opening.id,
      actor: { kind: 'athlete', id: `${opening.id}:athlete:${opening.athleteId}` },
      subject: { kind: 'season', id: `${opening.id}:nba-2026` },
      timestamp: { season: 2026, round: 42 },
      payload: { choice: 'ordinary', nextSeason: 2027, nextOpening: '2027-10-20' },
    });
    expect(saved.seasonArchive?.[0].draft).toBeUndefined();
    expect(saved.seasonArchive?.[0].results).toEqual(completed.results);
    expect(saved.league).toEqual(startNextNbaSharedSeason(completed).league);
    expect(saved.calendar?.regularStart).toBe(receipt?.payload.nextOpening);
    expect(storage.put.mock.calls.map(([, key]) => key)).toEqual(['slot-2', 'slot-2']);
    await expect(commitNbaSharedSeason(completed, () => saved, 2)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    const exact = storage.bytes('slot-2');
    career.unmount();
    const office = await linkedRoutes('/nba-front-office?season=shared&slot=2');
    expect(await office.findByText('2027 season')).toBeVisible();
    expect(office.getByText(/^Simulated opening/)).toHaveTextContent('Simulated opening 2027-10-20 · Ordinary rollover');
    fireEvent.click(office.getByRole('button', { name: 'Season archive' }));
    expect(office.getByText(/^Simulated opening/)).toHaveTextContent('Simulated opening 2027-10-20 · Ordinary rollover');
    expect(storage.bytes('slot-2')).toBe(exact);
    expect(storage.bytes()).toBe(sibling);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('refuses a manager decision from Player career and a forged simulated opening before writing', async () => {
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const prospectId = previewNbaSharedDraft(complete)!.prospects[0].id;
    const identity = { worldId: complete.id, season: complete.league.season, round: complete.league.round };
    const wrongRole = rollNbaSharedSeasonWithReceipt(complete, { ...identity, role: 'career', choice: 'manager-draft', prospectId });
    expect(wrongRole).toBe(complete);
    const exact = rollNbaSharedSeasonWithReceipt(complete, { ...identity, role: 'front-office', choice: 'manager-draft', prospectId });
    expect(exact.seasonArchive?.[0].draft?.picks.find(pick => pick.selectedBy === 'manager')?.playerId).toBe(prospectId);
    const altered = structuredClone(exact);
    altered.seasonArchive![0].seasonAdvance!.payload.nextOpening = '2027-10-21';
    await expect(commitNbaSharedSeason(complete, () => altered)).rejects.toThrow(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);
    const reopened = (await commitNbaSharedSeason(complete, () => exact))!;
    expect(await loadNbaSharedSeason()).toEqual(reopened);
    expect(storage.put).toHaveBeenCalledTimes(1);
  });
});
