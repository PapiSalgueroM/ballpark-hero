/**
 * Round 928: the manager slots through the REAL hook, wired the way the page
 * wires it. Two managers are created, the page is left and come back to, and
 * both are there; a parked career opens on its hub; leaving the page in the
 * middle of a swap never writes the outgoing career over the incoming one
 * (Round 567's pagehide write reads careerRef, which the swap empties first).
 * scripts/simClubManagerSlots.mjs plays whole careers through the swap.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SAVE_KEY, leanCareer, startCareer } from '@/lib/clubManager';
import { parkedKey, readSlots, activeSlot, SLOTS_INDEX_KEY } from '@/lib/clubManagerSlots';
import { clubManagerRequestedSlot, type ClubManagerSlotRequest } from '@/lib/clubManagerSaveKeys';
import { clubManagerCheckpointKey, pointKey, pointsIndexKey } from '@/lib/cmSavePointsStore';
import { createSaveFence, fenceKeyOf } from '@/lib/saveFence';
import { savedGames } from '@/data/continueSaves';
import ManagerSlotsScreen from '@/components/club-manager/ManagerSlotsScreen';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(),
  recordActivity: vi.fn(),
  recordStreakDay: vi.fn(),
}));

const { useClubManager } = await import('@/hooks/useClubManager');

/* eslint-disable @typescript-eslint/no-explicit-any */
let api: any = null;
function Harness({ requestedSlot, showSlotActions }: {
  requestedSlot?: ClubManagerSlotRequest;
  showSlotActions?: boolean;
} = {}) {
  api = useClubManager(requestedSlot);
  if (showSlotActions && api.phase === 'resume') return <ManagerSlotsScreen
    slots={api.slots} note={api.slotNote} onContinue={api.openSlot} onNew={api.newInSlot} onDelete={api.removeSlot}
  />;
  return null;
}
const clubAt = (key: string): string | null => {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw).clubName : null;
};
const recoveryKeys = (slot: number) => [pointsIndexKey(slot), pointKey(slot, 'extra'), clubManagerCheckpointKey(slot)];
const slotBytes = (slot: number) => [SAVE_KEY, parkedKey(slot), SLOTS_INDEX_KEY, fenceKeyOf(SAVE_KEY), ...recoveryKeys(slot)]
  .map(key => localStorage.getItem(key));

function keepRecovery(slot: number) {
  const [index, point, checkpoint] = recoveryKeys(slot);
  localStorage.setItem(index, '{"v":1,"points":[],"credited":[1],"blocked":[2]}');
  localStorage.setItem(point, 'saved point bytes ' + slot);
  localStorage.setItem(checkpoint, 'prior season bytes ' + slot);
}

beforeEach(() => { localStorage.clear(); api = null; });

async function start(club: string) {
  await waitFor(() => expect(api.phase).toBe('clubSelect'));
  act(() => api.chooseClub(club));
  act(() => api.confirmClub());
  expect(api.phase).toBe('hub');
  expect(api.career.clubName).toBe(club);
}

describe('Club Manager: three manager slots', () => {
  it('two managers survive leaving the page, and either one opens', async () => {
    const first = render(<Harness />);
    await start('Everton');
    act(() => api.showSlots());
    expect(api.phase).toBe('resume');
    expect(api.slots.map((v: any) => v.summary?.clubName ?? null)).toEqual(['Everton', null, null]);

    act(() => api.newInSlot(2));
    expect(api.phase).toBe('clubSelect');
    expect(clubAt(parkedKey(1))).toBe('Everton');
    await start('Lincoln City');
    expect(clubAt(SAVE_KEY)).toBe('Lincoln City');

    /* Leave the page and come back. */
    first.unmount();
    expect(readSlots().map(v => v.summary?.clubName ?? null)).toEqual(['Everton', 'Lincoln City', null]);
    const again = render(<Harness />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    expect(api.slots.map((v: any) => v.summary?.clubName ?? null)).toEqual(['Everton', 'Lincoln City', null]);
    expect(api.slots[1].active).toBe(true);

    /* A parked career opens on its hub, through the boot. */
    act(() => api.openSlot(1));
    await waitFor(() => expect(api.phase).toBe('hub'));
    expect(api.career.clubName).toBe('Everton');
    expect(activeSlot()).toBe(1);
    expect(clubAt(parkedKey(2))).toBe('Lincoln City');
    again.unmount();
  });

  it('leaving in the middle of a swap never writes the outgoing career back', async () => {
    const r = render(<Harness />);
    await start('Everton');
    act(() => api.showSlots());
    act(() => api.newInSlot(2));
    await start('Lincoln City');
    act(() => api.showSlots());
    /* Continue on slot 1, and the page goes before anything else renders. */
    act(() => { api.openSlot(1); r.unmount(); });
    expect(clubAt(SAVE_KEY)).toBe('Everton');
    expect(clubAt(parkedKey(2))).toBe('Lincoln City');
    expect(activeSlot()).toBe(1);
  });

  it('the screen asks before it deletes, and every tile says what it holds', async () => {
    const { default: ManagerSlotsScreen } = await import('@/components/club-manager/ManagerSlotsScreen');
    const onDelete = vi.fn(), onContinue = vi.fn(), onNew = vi.fn();
    const summary = { managerName: null, clubName: 'Everton', season: 4, worldSeason: '2029-30', trophies: 2, eraId: 'now', eraLabel: '2026-27', historic: false, sacked: false };
    const slots = [
      { slot: 1, active: true, summary, damaged: false },
      { slot: 2, active: false, summary: null, damaged: false },
      { slot: 3, active: false, summary: null, damaged: true },
    ];
    const r = render(<ManagerSlotsScreen slots={slots} onContinue={onContinue} onNew={onNew} onDelete={onDelete} />);
    const tile = (n: number) => r.getByTestId(`cm-slot-${n}`);
    expect(tile(1).textContent).toContain('Everton');
    expect(tile(1).textContent).toContain('2 trophies');
    expect(tile(2).textContent).toContain('Empty slot');
    expect(tile(3).textContent).toContain('could not be read');
    act(() => { r.getByRole('button', { name: 'Delete' }).click(); });
    expect(onDelete).not.toHaveBeenCalled();
    expect(tile(1).textContent).toContain('for good');
    act(() => { r.getByRole('button', { name: 'Keep' }).click(); });
    expect(onDelete).not.toHaveBeenCalled();
    act(() => { r.getByRole('button', { name: 'Delete' }).click(); });
    act(() => { r.getAllByRole('button', { name: 'Delete' })[0].click(); });
    expect(onDelete).toHaveBeenCalledWith(1);
    act(() => { r.getByRole('button', { name: 'New manager' }).click(); });
    expect(onNew).toHaveBeenCalledWith(2);
    /* Review: clearing an unreadable save asks first too. */
    onNew.mockClear();
    act(() => { r.getByRole('button', { name: 'Clear it, new manager' }).click(); });
    expect(onNew).not.toHaveBeenCalled();
    /* Round 1323: the bytes go to a backup first, so the confirm says a copy is kept. */
    expect(tile(3).textContent).toContain('offers to put it back');
    act(() => { r.getByRole('button', { name: 'Clear it' }).click(); });
    expect(onNew).toHaveBeenCalledWith(3);
    r.unmount();
  });

  it('imports a career from the save files dialog into the chosen empty slot', async () => {
    const { ManagerSaveFilesButton } = await import('@/components/club-manager/ClubManagerFrame');
    const { clubManagerDownload } = await import('@/lib/clubManagerPortable');
    const original = leanCareer(startCareer('Everton'));
    const peer = JSON.stringify(leanCareer(startCareer('Lincoln City')));
    localStorage.setItem(parkedKey(3), peer);
    const download = clubManagerDownload(JSON.stringify(original));
    expect(download).not.toBeNull();
    const file = new File([download!], 'club-manager-slot-1.json', { type: 'application/json' });
    const onImported = vi.fn();
    const r = render(<MemoryRouter><ManagerSaveFilesButton onImported={onImported}>Import a career</ManagerSaveFilesButton></MemoryRouter>);
    const opener = r.getByRole('button', { name: 'Import a career' });
    fireEvent.click(opener);
    const dialog = within(await r.findByRole('dialog', { name: 'Save files' }));
    expect(dialog.queryByRole('button', { name: 'Import into slot 3' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Import into slot 2' }));
    fireEvent.change(dialog.getByLabelText('Club Manager save file'), { target: { files: [file] } });
    await dialog.findByText('Career imported into slot 2.');
    expect(onImported).toHaveBeenCalledOnce();
    expect(JSON.parse(localStorage.getItem(parkedKey(2))!)).toEqual({ ...original, importedFromFile: true });
    expect(localStorage.getItem(parkedKey(3))).toBe(peer);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(dialog.getByRole('link', { name: 'Open slot 2' })).toHaveAttribute('href', '/club-manager?slot=2');
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('delete takes one career and leaves the other', async () => {
    const r = render(<Harness />);
    await start('Everton');
    act(() => api.showSlots());
    act(() => api.newInSlot(3));
    await start('Lincoln City');
    act(() => api.showSlots());
    keepRecovery(1);
    keepRecovery(3);
    const remaining = slotBytes(3);
    act(() => api.removeSlot(1));
    expect(recoveryKeys(1).map(key => localStorage.getItem(key))).toEqual([null, null, null]);
    expect(slotBytes(3)).toEqual(remaining);
    expect(api.slots.map((v: any) => v.summary?.clubName ?? null)).toEqual([null, null, 'Lincoln City']);
    expect(api.phase).toBe('resume');
    /* New manager never starts over a career. */
    act(() => api.newInSlot(3));
    expect(api.phase).toBe('resume');
    expect(clubAt(SAVE_KEY)).toBe('Lincoln City');
    act(() => api.removeSlot(3));
    expect(api.phase).toBe('clubSelect');
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(recoveryKeys(3).map(key => localStorage.getItem(key))).toEqual([null, null, null]);
    r.unmount();
  });

  it('keeps the active career and recovery when another tab saves before delete is confirmed', async () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(startCareer('Everton')));
    const r = render(<Harness showSlotActions />);
    const tile = within(await r.findByTestId('cm-slot-1'));
    keepRecovery(1);
    fireEvent.click(tile.getByRole('button', { name: 'Delete' }));

    const otherTab = createSaveFence(localStorage);
    otherTab.adopt(SAVE_KEY);
    expect(otherTab.write(SAVE_KEY, () => {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...api.career, mentality: 'attacking' }));
      return true;
    })).toBe('written');
    const before = slotBytes(1);
    fireEvent.click(tile.getByRole('button', { name: 'Delete' }));

    expect(api.saveMoved).toBe(true);
    expect(api.phase).toBe('resume');
    expect(slotBytes(1)).toEqual(before);
    r.unmount();
  });

  it.each([1, 2])('keeps slot %i and its recovery when the browser refuses a confirmed delete', async slot => {
    const key = slot === 1 ? SAVE_KEY : parkedKey(slot);
    localStorage.setItem(key, JSON.stringify(startCareer('Everton')));
    const r = render(<Harness showSlotActions />);
    const tile = within(await r.findByTestId(`cm-slot-${slot}`));
    keepRecovery(slot);
    const before = slotBytes(slot);
    const originalRemove = Storage.prototype.removeItem;
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, name) {
      if (name === key) {
        if (slot === 2) throw new DOMException('Blocked', 'SecurityError');
        return;
      }
      return originalRemove.call(this, name);
    });
    try {
      fireEvent.click(tile.getByRole('button', { name: 'Delete' }));
      fireEvent.click(tile.getByRole('button', { name: 'Delete' }));
      expect(r.getByText(/manager slot could not be cleared/i)).toBeInTheDocument();
      expect(api.phase).toBe('resume');
      expect(api.slots[slot - 1].summary?.clubName).toBe('Everton');
      expect(slotBytes(slot)).toEqual(before);
    } finally {
      remove.mockRestore();
      r.unmount();
    }
  });

  it('keeps the damaged save and recovery when the browser ignores a confirmed Clear it', async () => {
    localStorage.setItem(SAVE_KEY, 'damaged save bytes');
    const r = render(<Harness showSlotActions />);
    const tile = within(await r.findByTestId('cm-slot-1'));
    keepRecovery(1);
    const before = slotBytes(1);
    const originalRemove = Storage.prototype.removeItem;
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, name) {
      if (name !== SAVE_KEY) originalRemove.call(this, name);
    });
    try {
      fireEvent.click(tile.getByRole('button', { name: 'Clear it, new manager' }));
      fireEvent.click(tile.getByRole('button', { name: 'Clear it' }));
      expect(r.getByText(/manager slot could not be cleared/i)).toBeInTheDocument();
      expect(api.phase).toBe('resume');
      expect(api.slots[0].damaged).toBe(true);
      expect(slotBytes(1)).toEqual(before);
    } finally {
      remove.mockRestore();
      r.unmount();
    }
  });
});

/* Round 928 review: two tabs on one store. Tab A holds Everton (slot 1);
   tab B switches to Lincoln City (slot 2), which moves Lincoln to SAVE_KEY
   and drops its parked copy. Before the fix, A's next write (closing it, or
   any change) put Everton over Lincoln, and Lincoln was gone for good. */
let tabA: any = null;
let tabB: any = null;
function TabA() { tabA = useClubManager(); return null; }
function TabB() { tabB = useClubManager(); return null; }
const names = () => readSlots().map(v => v.summary?.clubName ?? null);

async function twoCareersOnSlotOne(beforeB?: () => void) {
  const a = render(<TabA />);
  await waitFor(() => expect(tabA.phase).toBe('clubSelect'));
  act(() => tabA.chooseClub('Everton'));
  act(() => tabA.confirmClub());
  act(() => tabA.showSlots());
  act(() => tabA.newInSlot(2));
  act(() => tabA.chooseClub('Lincoln City'));
  act(() => tabA.confirmClub());
  act(() => tabA.showSlots());
  act(() => tabA.openSlot(1));
  await waitFor(() => expect(tabA.phase).toBe('hub'));
  expect(tabA.career.clubName).toBe('Everton');
  expect(activeSlot()).toBe(1);
  expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  beforeB?.();
  const b = render(<TabB />);
  await waitFor(() => expect(tabB.phase).toBe('resume'));
  act(() => tabB.openSlot(2));
  await waitFor(() => expect(tabB.phase).toBe('hub'));
  expect(tabB.career.clubName).toBe('Lincoln City');
  expect(activeSlot()).toBe(2);
  expect(clubAt(SAVE_KEY)).toBe('Lincoln City');
  expect(clubAt(parkedKey(1))).toBe('Everton');
  return { a, b };
}

describe('Club Manager slots: two tabs on one device', () => {
  beforeEach(() => { tabA = null; tabB = null; });

  it('closing the old tab after a switch in another never wipes the career switched in', async () => {
    const { a, b } = await twoCareersOnSlotOne();
    b.unmount();
    a.unmount();
    expect(clubAt(SAVE_KEY)).toBe('Lincoln City');
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  });

  it('a change in the old tab writes nothing over the other career and goes back to the managers', async () => {
    const { a, b } = await twoCareersOnSlotOne();
    act(() => tabA.setMentality('attacking'));
    await waitFor(() => expect(tabA.phase).toBe('resume'));
    expect(tabA.slotNote).toContain('another tab');
    expect(clubAt(SAVE_KEY)).toBe('Lincoln City');
    /* The old tab can still open Everton, which parks Lincoln where it belongs. */
    act(() => tabA.openSlot(1));
    await waitFor(() => expect(tabA.phase).toBe('hub'));
    expect(tabA.career.clubName).toBe('Everton');
    expect(clubAt(parkedKey(2))).toBe('Lincoln City');
    a.unmount();
    b.unmount();
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  });

  /* Second review: the live match viewer marks the clock at half time, when
     the tab is hidden and at pagehide, and markMinute wrote straight to
     SAVE_KEY. A match left on screen in the old tab put Everton over Lincoln. */
  it('the old tab live clock writes nothing over the career switched in', async () => {
    let m0 = 0;
    const { a, b } = await twoCareersOnSlotOne(() => {
      let guard = 0;
      while (tabA.phase !== 'halftime' && guard++ < 20) act(() => tabA.play());
      expect(tabA.career.live).toBeTruthy();
      m0 = tabA.career.live.minute ?? 0;
    });
    b.unmount();
    act(() => tabA.markMinute(m0 + 10));
    expect(clubAt(SAVE_KEY)).toBe('Lincoln City');
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
    a.unmount();
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  }, 60000);

  it('Managers tapped on the old tab hub writes nothing over the other career', async () => {
    const { a, b } = await twoCareersOnSlotOne();
    b.unmount();
    act(() => tabA.showSlots());
    expect(tabA.phase).toBe('resume');
    /* The old career is let go, so its week is not shown on Lincoln's tile. */
    expect(tabA.career).toBeNull();
    a.unmount();
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  });

  it('a new manager from the old tab managers screen parks the other career where it belongs', async () => {
    const { a, b } = await twoCareersOnSlotOne(() => {
      act(() => tabA.showSlots());
      expect(tabA.phase).toBe('resume');
    });
    b.unmount();
    act(() => tabA.newInSlot(3));
    expect(tabA.phase).toBe('clubSelect');
    expect(clubAt(parkedKey(2))).toBe('Lincoln City');
    a.unmount();
    expect(names()).toEqual(['Everton', 'Lincoln City', null]);
  });

  it('the old tab managers screen follows the other tab, and a stale New manager says why it did nothing', async () => {
    const { a, b } = await twoCareersOnSlotOne(() => { act(() => tabA.showSlots()); });
    b.unmount();
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: SAVE_KEY })); });
    expect(tabA.slots.map((v: any) => v.active)).toEqual([false, true, false]);
    expect(tabA.career).toBeNull();
    /* A tile drawn before the other tab filled slot 3 (simulated by filling it
       under the screen) gets a note, never a silent dead button. */
    localStorage.setItem(parkedKey(3), localStorage.getItem(parkedKey(1)) as string);
    act(() => tabA.newInSlot(3));
    expect(tabA.phase).toBe('resume');
    expect(tabA.slotNote).toContain('holds a career now');
    a.unmount();
  });
});

describe('Club Manager slots: Retire and Start New Career keep the career', () => {
  it('parks the career and starts the new one in an empty slot, and with every slot full deletes nothing', async () => {
    const r = render(<Harness />);
    await start('Everton');
    act(() => api.startNew());
    expect(api.phase).toBe('clubSelect');
    expect(clubAt(parkedKey(1))).toBe('Everton');
    await start('Lincoln City');
    act(() => api.startNew());
    await start('Millwall');
    expect(names()).toEqual(['Everton', 'Lincoln City', 'Millwall']);
    act(() => api.startNew());
    expect(api.phase).toBe('resume');
    expect(api.slotNote).toContain('All three slots');
    expect(names()).toEqual(['Everton', 'Lincoln City', 'Millwall']);
    r.unmount();
  });
});

/* Round 928 review: opening a parked era slot must wait for that era's
   squads. The squads are taken away again after the save is made, so the
   hook has to fetch them itself; a slot that loads straight from SAVE_KEY
   without them never reaches its hub. */
describe('Club Manager slots: a parked era career', () => {
  it('opens through the era boot, squads first', async () => {
    const eras = await import('@/lib/clubManagerEras');
    const { startCareer, trimCareer, leanCareer } = await import('@/lib/clubManager');
    await eras.ensureEraRosters('era2010');
    const barca = startCareer('Barcelona', 'era2010');
    localStorage.setItem(SAVE_KEY, JSON.stringify(trimCareer(startCareer('Everton'))));
    localStorage.setItem(parkedKey(2), JSON.stringify(leanCareer(barca)));
    delete eras.HISTORIC_ROSTERS.era2010;
    delete eras.HISTORIC_PARTIAL.era2010;
    expect(eras.eraRostersLoaded('era2010')).toBe(false);

    const r = render(<Harness />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    expect(api.slots[1].summary?.eraId).toBe('era2010');
    act(() => api.openSlot(2));
    await waitFor(() => expect(api.phase).toBe('hub'), { timeout: 15000 });
    expect(api.career.clubName).toBe('Barcelona');
    expect(api.career.eraId).toBe('era2010');
    expect(eras.eraRostersLoaded('era2010')).toBe(true);
    expect(activeSlot()).toBe(2);
    expect(clubAt(parkedKey(1))).toBe('Everton');
    r.unmount();
  }, 30000);
});

describe('Club Manager slots from the Home Continue row', () => {
  const storageBytes = () => Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)]));
  const cards = () => savedGames(localStorage, true).filter(({ game }) => game.path === '/club-manager');
  const hold = (club: string) => JSON.stringify(leanCareer(startCareer(club)));

  it('lists active slot 2 and parked slots in order, reading without writes', () => {
    localStorage.setItem(SLOTS_INDEX_KEY, '{"v":1,"active":2}');
    localStorage.setItem(SAVE_KEY, hold('Everton'));
    localStorage.setItem(parkedKey(1), hold('Lincoln City'));
    localStorage.setItem(parkedKey(2), hold('Millwall'));
    localStorage.setItem(parkedKey(3), '{truncated save');
    const before = storageBytes();

    expect(cards().map(({ entry, description }) => [entry.path, description])).toEqual([
      ['/club-manager?slot=1', 'Lincoln City, season 1'],
      ['/club-manager?slot=2', 'Everton, season 1'],
    ]);
    expect(storageBytes()).toEqual(before);
    localStorage.removeItem(SAVE_KEY);
    expect(cards().map(({ entry }) => entry.path)).toEqual(['/club-manager?slot=1']);
  });

  it.each([1, 2, 3])('opens slot %s directly while preserving each other manager', async slot => {
    const names = ['Everton', 'Lincoln City', 'Millwall'];
    const saves = names.map(hold);
    localStorage.setItem(SLOTS_INDEX_KEY, '{"v":1,"active":2}');
    localStorage.setItem(SAVE_KEY, saves[1]);
    localStorage.setItem(parkedKey(1), saves[0]);
    localStorage.setItem(parkedKey(3), saves[2]);

    const r = render(<Harness requestedSlot={clubManagerRequestedSlot('?slot=' + slot)} />);
    await waitFor(() => expect(api.phase).toBe('hub'));
    expect(api.career.clubName).toBe(names[slot - 1]);
    expect(activeSlot()).toBe(slot);
    expect(readSlots().map(v => v.summary?.clubName)).toEqual(names);
    expect(localStorage.getItem(parkedKey(slot))).toBeNull();
    for (const other of [1, 2, 3].filter(n => n !== slot)) {
      expect(localStorage.getItem(parkedKey(other))).toBe(saves[other - 1]);
    }
    act(() => api.showSlots());
    r.rerender(<Harness requestedSlot={slot} />);
    expect(api.phase).toBe('resume');
  });

  it.each([null, '{"v":1,"active":2}'])('resumes the active Home manager for slot index %s', async index => {
    if (index !== null) localStorage.setItem(SLOTS_INDEX_KEY, index);
    const parked = parkedKey(index === null ? 2 : 1);
    localStorage.setItem(SAVE_KEY, hold('Everton'));
    localStorage.setItem(parked, hold('Lincoln City'));
    const before = storageBytes();
    render(<Harness requestedSlot={clubManagerRequestedSlot('?resume=active')} />);
    await waitFor(() => expect(api.phase).toBe('hub'));
    expect(api.career.clubName).toBe('Everton');
    expect(activeSlot()).toBe(index === null ? 1 : 2);
    expect(localStorage.getItem(parked)).toBe(before[parked]);
    expect(localStorage.getItem(SLOTS_INDEX_KEY)).toBe(index);
  });

  it.each([
    ['?resume=active', '{broken'],
    ['?resume=active', '{"active":7}'],
    ['?resume=active&slot=2', '{"active":2}'],
    ['?resume=active&resume=active', '{"active":2}'],
  ])('returns an invalid active-resume link %s to the chooser for index %s', async (search, index) => {
    localStorage.setItem(SAVE_KEY, hold('Everton'));
    localStorage.setItem(SLOTS_INDEX_KEY, index);
    localStorage.setItem(parkedKey(1), hold('Lincoln City'));
    const before = storageBytes();
    render(<Harness requestedSlot={clubManagerRequestedSlot(search)} />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    expect(api.career).toBeNull();
    expect(api.slotNote).toContain('could not be opened');
    expect(storageBytes()).toEqual(before);
  });

  it('returns a stale active-resume link to the chooser if the index changes while loading', async () => {
    const eras = await import('@/lib/clubManagerEras');
    await eras.ensureEraRosters('era2020');
    localStorage.setItem(SAVE_KEY, JSON.stringify(leanCareer(startCareer('Liverpool', 'era2020'))));
    localStorage.setItem(SLOTS_INDEX_KEY, '{"active":2}');
    localStorage.setItem(parkedKey(1), hold('Everton'));
    delete eras.HISTORIC_ROSTERS.era2020;
    let finish = () => {};
    const load = vi.spyOn(eras, 'ensureEraRosters').mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    try {
      render(<Harness requestedSlot={clubManagerRequestedSlot('?resume=active')} />);
      await waitFor(() => expect(load).toHaveBeenCalledWith('era2020'));
      localStorage.setItem(SLOTS_INDEX_KEY, '{"active":1}');
      const afterMove = storageBytes();
      await act(async () => { finish(); });
      expect(api.phase).toBe('resume');
      expect(api.career).toBeNull();
      expect(api.slotNote).toContain('could not be opened');
      expect(storageBytes()).toEqual(afterMove);
    } finally { load.mockRestore(); }
  });

  it('opens the parked career if the active slot is empty', async () => {
    localStorage.setItem(SLOTS_INDEX_KEY, '{"v":1,"active":2}');
    localStorage.setItem(parkedKey(3), hold('Lincoln City'));
    render(<Harness requestedSlot={3} />);
    await waitFor(() => expect(api.phase).toBe('hub'));
    expect(api.career.clubName).toBe('Lincoln City');
    expect(activeSlot()).toBe(3);
    expect(readSlots().map(v => v.summary?.clubName ?? null)).toEqual([null, null, 'Lincoln City']);
  });

  it.each(['?slot=2', '?slot=3', '?slot=7', '?slot=1&slot=2', '?slot=02', '?slot='])(
    'puts an unavailable or ambiguous %s link in the chooser without writes',
    async search => {
      localStorage.setItem(SAVE_KEY, hold('Everton'));
      localStorage.setItem(parkedKey(3), '{unreadable');
      const before = storageBytes();
      render(<Harness requestedSlot={clubManagerRequestedSlot(search)} />);
      await waitFor(() => expect(api.phase).toBe('resume'));
      expect(api.career).toBeNull();
      expect(api.slotNote).toContain('could not be opened');
      expect(storageBytes()).toEqual(before);
    },
  );

  it('leaves the active career and a deeply damaged destination in place', async () => {
    localStorage.setItem(SAVE_KEY, hold('Everton'));
    const damaged = JSON.parse(hold('Lincoln City'));
    damaged.squad = [null];
    localStorage.setItem(parkedKey(2), JSON.stringify(damaged));
    const before = storageBytes();
    render(<Harness requestedSlot={2} />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    expect(api.career).toBeNull();
    expect(storageBytes()).toEqual(before);
  });

  it('lets another manager open after backing out of a failed era download', async () => {
    const eras = await import('@/lib/clubManagerEras');
    await eras.ensureEraRosters('era2020');
    localStorage.setItem(SAVE_KEY, hold('Everton'));
    localStorage.setItem(parkedKey(2), JSON.stringify(leanCareer(startCareer('Liverpool', 'era2020'))));
    delete eras.HISTORIC_ROSTERS.era2020;
    const load = vi.spyOn(eras, 'ensureEraRosters').mockRejectedValueOnce(new Error('Era unavailable'));
    const before = storageBytes();
    try {
      render(<Harness requestedSlot={2} />);
      await waitFor(() => expect(api.bootError).toBeTruthy());
      expect(storageBytes()).toEqual(before);
      act(() => api.showSlots());
      expect(api.phase).toBe('resume');
      act(() => api.openSlot(1));
      await waitFor(() => expect(api.phase).toBe('hub'));
      expect(api.career.clubName).toBe('Everton');
      expect(activeSlot()).toBe(1);
      expect(localStorage.getItem(parkedKey(2))).toBe(before[parkedKey(2)]);
      expect(load).toHaveBeenCalledTimes(1);
    } finally {
      load.mockRestore();
    }
  });

  it('opens the chooser for a missing direct link in a new browser', async () => {
    render(<Harness requestedSlot={2} />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    expect(api.slots).toHaveLength(3);
    expect(storageBytes()).toEqual({});
  });
});
