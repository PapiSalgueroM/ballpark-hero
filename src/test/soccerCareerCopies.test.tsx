import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import BrokenSaveRestore, { SoccerTransferNoticeTarget } from '@/components/BrokenSaveRestore';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SoccerCareerSlots from '@/components/soccer-career/SoccerCareerSlots';
import { continueSaveEntries, SOCCER_CAREER_SAVE } from '@/data/continueSaves';
import { backupKeysOf } from '@/lib/brokenSaveRecovery';
import { createCareerCopy, previewCareerCopy, type CopySource } from '@/lib/soccerCareerCopies';
import { soccerCareerCheckpointKey } from '@/lib/soccerCareerCheckpoint';
import { acceptOffer, advanceYouthYear, FALLBACK_CLUBS, initCareer, repairCareer, type CareerState } from '@/lib/soccerCareerEngine';
import { decodeSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { readSoccerCareerSavedAt } from '@/lib/soccerCareerSaveReceipt';
import { fenceKeyOf } from '@/lib/saveFence';

const slots = continueSaveEntries(SOCCER_CAREER_SAVE);
const [one, two, three] = slots.map(slot => slot.saveKey);
const archive = one + '.broken-2026-12-12T11-00-00';
const checkpoint = soccerCareerCheckpointKey(one);
const skills = { pace: 70, shooting: 71, passing: 67, dribbling: 65, defending: 52, physical: 60, reflexes: 40 };
function player(name: string) {
  return initCareer(name, 'England', 'ST', '2020-24', skills, 66, 2023, FALLBACK_CLUBS, null, 90);
}

function mount() {
  return render(<MemoryRouter><SoccerCareerSlots slots={slots} backPath="/soccer-career" /></MemoryRouter>);
}
const button = (name: string) => screen.getByRole('button', { name });
const dialog = () => within(screen.getByRole('alertdialog', { name: 'Preview career copy' }));
const label = (name: string) => fireEvent.change(dialog().getByLabelText('Copy name'), { target: { value: name } });
const local = (raw: string): CopySource => ({ kind: 'archive', key: archive, slotKey: one, raw });
const fileFor = (raw: string, version = 1) => new File([
  JSON.stringify({ format: 'douknowball-soccer-career', version, save: raw }),
], 'saved-career.json', { type: 'application/json' });

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(0.61);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('Soccer Career independent copies', () => {
  it('keeps the recovery prompt in the page after the slots, and leaves the archive available after dismissal', () => {
    const original = serializeSoccerCareerSave(player('Active'), 1);
    const held = serializeSoccerCareerSave(player('Earlier'), 1);
    localStorage.setItem(one, original);
    localStorage.setItem(archive, held);
    function Chooser() {
      const [target, setTarget] = useState<HTMLDivElement | null>(null);
      return <MemoryRouter><SoccerTransferNoticeTarget.Provider value={setTarget}>
        <SoccerCareerSlots slots={slots} backPath="/soccer-career" />
        <BrokenSaveRestore pathname="/soccer-career?view=saves" transferTarget={target} />
      </SoccerTransferNoticeTarget.Provider></MemoryRouter>;
    }
    render(<Chooser />);
    const notice = screen.getByRole('region', { name: 'Your kept aside save' });
    expect(notice.closest('[data-career-save-notice]')).toBeInTheDocument();
    expect(notice).not.toHaveClass('fixed');
    expect(screen.getByRole('link', { name: 'Resume slot 1' }).compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(button('Leave it aside'));
    expect(notice).not.toBeInTheDocument();
    expect(button('Preview recovery copy 1')).toBeVisible();
    expect(localStorage.getItem(archive)).toBe(held);
    expect(localStorage.getItem(one)).toBe(original);
  });

  it('previews a legacy archive without writes, cancels with focus, and restores into the selected empty slot', async () => {
    const held = serializeSoccerCareerSave(player('Earlier forward'));
    const current = serializeSoccerCareerSave(player('Current forward'), 1);
    localStorage.setItem(archive, held);
    localStorage.setItem(one, current);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    mount();
    const opener = button('Preview recovery copy 1');
    fireEvent.click(opener);
    expect(dialog().getByText(/Earlier save format/)).toBeVisible();
    expect(dialog().queryByLabelText('Slot 1')).toBeNull();
    expect(button('Save copy in slot 2')).toBeDisabled();
    fireEvent.click(button('Cancel'));
    await waitFor(() => expect(opener).toHaveFocus(), { timeout: 10000 });
    expect(writes).not.toHaveBeenCalled();
    fireEvent.click(opener);
    label('  Earlier    season ');
    fireEvent.click(dialog().getByLabelText('Slot 3'));
    fireEvent.click(button('Save copy in slot 3'));
    const start = screen.getByRole('link', { name: 'Resume slot 3' });
    await waitFor(() => expect(start).toHaveFocus(), { timeout: 10000 });
    expect(start).toHaveAttribute('href', '/soccer-career?slot=3');
    expect(screen.getByText('Earlier season')).toBeVisible();
    const raw = localStorage.getItem(three)!;
    expect(decodeSoccerCareerSave(raw)).toEqual({ version: 0, value: {
      ...(parseSoccerCareerSave(held) as object), careerCopyName: 'Earlier season', restoredFromCheckpoint: true,
    } });
    expect(readSoccerCareerSavedAt(localStorage, three, raw)).toBeTruthy();
    expect(localStorage.getItem(two)).toBeNull();
    expect(localStorage.getItem(archive)).toBe(held);
    expect(localStorage.getItem(one)).toBe(current);
  });

  it('preserves a packed, pending contract decision and applies the selected offer only to the copy after reload', () => {
    const ready = advanceYouthYear(player('Homegrown'), FALLBACK_CLUBS, true);
    expect(ready.pendingOffers.length).toBeGreaterThan(0);
    const raw = serializeSoccerCareerSave({ ...ready, retainedHistory: 'club history'.repeat(9000) } as CareerState, 1);
    expect(JSON.parse(raw).seasons.format).toBe('lz-string-utf16-career');
    localStorage.setItem(one, raw);
    const view = mount();
    fireEvent.click(button('Make a copy of slot 1'));
    expect(dialog().getByText(/First contract/)).toBeVisible();
    label('Try a different offer');
    fireEvent.click(button('Save copy in slot 2'));
    const copied = localStorage.getItem(two)!;
    const decoded = decodeSoccerCareerSave(copied);
    expect(decoded.version).toBe(1);
    expect(decoded.value).toEqual({ ...(parseSoccerCareerSave(raw) as object),
      careerCopyName: 'Try a different offer', restoredFromCheckpoint: true });
    const before = repairCareer(decoded.value as CareerState);
    const after = acceptOffer(before, before.pendingOffers[0]);
    expect(after.phase).not.toBe('contract_offer');
    expect(after.restoredFromCheckpoint).toBe(true);
    expect(after.careerCopyName).toBe('Try a different offer');
    localStorage.setItem(two, serializeSoccerCareerSave(after, 1));
    view.unmount();
    mount();
    expect(screen.getByText('Try a different offer')).toBeVisible();
    expect(localStorage.getItem(one)).toBe(raw);
    expect((parseSoccerCareerSave(raw) as CareerState).phase).toBe('contract_offer');
  });

  it('keeps an unrevealed ceremony private without removing the earned award', () => {
    const initial = player('Nominee');
    const year = initial.seasons.at(-1)!.year;
    const night = { ...initial, phase: 'ballon_dor', pendingBallonDor: { year },
      awards: [{ name: "Ballon d'Or", year, emoji: '🏆' }, { name: 'Golden Boot', year, emoji: '👟' }] } as CareerState;
    const raw = serializeSoccerCareerSave(night, 1);
    expect(previewCareerCopy(local(raw))?.awards).toBe(1);
    expect((parseSoccerCareerSave(raw) as CareerState).awards).toHaveLength(2);
    const seen = serializeSoccerCareerSave({ ...night, pendingBallonDor: { ...night.pendingBallonDor!, revealed: true } }, 1);
    expect(previewCareerCopy(local(seen))?.awards).toBe(2);
  });

  it('renames a save after confirmation, preserving the previous bytes, eligibility, version and checkpoint', async () => {
    const raw = serializeSoccerCareerSave(player('Homegrown'));
    const original = parseSoccerCareerSave(raw) as CareerState;
    localStorage.setItem(one, raw);
    localStorage.setItem(checkpoint, raw);
    const view = mount();
    const opener = button('Rename save in slot 1');
    fireEvent.click(opener);
    expect(button('Save name')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Save name'), { target: { value: 'Unconfirmed' } });
    fireEvent.click(button('Cancel'));
    await waitFor(() => expect(opener).toHaveFocus(), { timeout: 10000 });
    expect(localStorage.getItem(one)).toBe(raw);
    expect(backupKeysOf(slots[0], localStorage)).toEqual([]);
    fireEvent.click(opener);
    fireEvent.change(screen.getByLabelText('Save name'), { target: { value: '  Youth   years  ' } });
    fireEvent.click(button('Save name'));
    const updated = localStorage.getItem(one)!;
    expect(decodeSoccerCareerSave(updated)).toEqual({ version: 0, value: { ...original, careerCopyName: 'Youth years' } });
    expect(backupKeysOf(slots[0], localStorage).map(key => localStorage.getItem(key))).toEqual([raw]);
    expect(localStorage.getItem(checkpoint)).toBe(raw);
    expect(readSoccerCareerSavedAt(localStorage, one, updated)).toBeTruthy();
    view.unmount();
    mount();
    expect(screen.getByText('Youth years')).toBeVisible();
    fireEvent.click(button('Rename save in slot 1'));
    expect(screen.getByLabelText('Save name')).toHaveValue('Youth years');
    expect(button('Save name')).toBeDisabled();
  });

  it('never renames a different career that arrived during confirmation', () => {
    const raw = serializeSoccerCareerSave(player('Original'), 1);
    const newer = serializeSoccerCareerSave(player('New career'), 1);
    localStorage.setItem(one, raw);
    mount();
    fireEvent.click(button('Rename save in slot 1'));
    fireEvent.change(screen.getByLabelText('Save name'), { target: { value: 'Another path' } });
    localStorage.setItem(one, newer);
    fireEvent.click(button('Save name'));
    expect(localStorage.getItem(one)).toBe(newer);
    expect(screen.getByRole('status')).toHaveTextContent('This slot changed');
    expect(screen.getByText('New career')).toBeVisible();
  });

  it('can duplicate a checkpoint and never displaces a different retained checkpoint', () => {
    const kept = serializeSoccerCareerSave(player('Saved winger'), 1);
    localStorage.setItem(one, serializeSoccerCareerSave(player('Active winger'), 1));
    localStorage.setItem(checkpoint, kept);
    localStorage.setItem(soccerCareerCheckpointKey(two), kept);
    mount();
    fireEvent.click(screen.getAllByText('Last season checkpoint')[0]);
    fireEvent.click(button('Copy checkpoint from slot 1'));
    expect(dialog().queryByLabelText('Slot 2')).toBeNull();
    label('Reserve');
    fireEvent.click(button('Save copy in slot 3'));
    expect(localStorage.getItem(soccerCareerCheckpointKey(two))).toBe(kept);
    expect(localStorage.getItem(checkpoint)).toBe(kept);
    expect(parseSoccerCareerSave(localStorage.getItem(three)!)).toMatchObject({ playerName: 'Saved winger', restoredFromCheckpoint: true });
  });

  it.each(['source', 'destination', 'checkpoint'])('refuses a changed %s after preview even without a storage notification', target => {
    const initial = serializeSoccerCareerSave(player('Original'), 1);
    const changed = serializeSoccerCareerSave(player('Updated'), 1);
    localStorage.setItem(archive, initial);
    mount();
    fireEvent.click(button('Preview recovery copy 1'));
    label('New path');
    const key = target === 'source' ? archive : target === 'destination' ? one : checkpoint;
    localStorage.setItem(key, changed);
    fireEvent.click(button('Save copy in slot 1'));
    expect(screen.getByRole('status')).toHaveTextContent('original or destination changed');
    expect(localStorage.getItem(key)).toBe(changed);
    expect(localStorage.getItem(one)).toBe(key === one ? changed : null);
    expect(localStorage.getItem(fenceKeyOf(one))).toBeNull();
  });

  it('refuses archive replacement between the generation claim and the final write', () => {
    const raw = serializeSoccerCareerSave(player('Original'), 1);
    localStorage.setItem(archive, raw);
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, next) {
      write.call(this, key, next);
      if (key === fenceKeyOf(two)) write.call(this, archive, 'concurrent edit');
    });
    expect(createCareerCopy(localStorage, local(raw), two, 'Backup')).toBe('changed');
    expect(localStorage.getItem(two)).toBeNull();
    expect(localStorage.getItem(fenceKeyOf(two))).toBeNull();
    expect(localStorage.getItem(archive)).toBe('concurrent edit');
  });

  it('keeps the entered name on quota failure and retries only after explicit confirmation', () => {
    const raw = serializeSoccerCareerSave(player('Retry'), 1);
    localStorage.setItem(one, raw);
    mount();
    fireEvent.click(button('Make a copy of slot 1'));
    label('Plan B');
    const write = Storage.prototype.setItem;
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, next) {
      if (key === two) throw new DOMException('Full', 'QuotaExceededError');
      write.call(this, key, next);
    });
    fireEvent.click(button('Save copy in slot 2'));
    expect(dialog().getByRole('alert')).toHaveTextContent('storage');
    expect(dialog().getByLabelText('Copy name')).toHaveValue('Plan B');
    expect(localStorage.getItem(two)).toBeNull();
    expect(localStorage.getItem(one)).toBe(raw);
    expect(localStorage.getItem(fenceKeyOf(two))).toBeNull();
    fail.mockRestore();
    fireEvent.click(button('Save copy in slot 2'));
    expect(screen.getByText('Plan B')).toBeVisible();
    expect(localStorage.getItem(one)).toBe(raw);
  });

  it('looks at a portable file before any writes, validates its version, and keeps imported scoring restrictions', async () => {
    const raw = serializeSoccerCareerSave(player('File player'), 1);
    mount();
    const input = screen.getByLabelText('Choose a file to preview');
    fireEvent.change(input, { target: { files: [fileFor(raw, 99)] } });
    await screen.findByText(/needs a newer version/, {}, { timeout: 10000 });
    expect(localStorage.length).toBe(0);
    fireEvent.change(input, { target: { files: [fileFor(raw)] } });
    await screen.findByText(/Readable in the current save format/, {}, { timeout: 10000 });
    expect(localStorage.length).toBe(0);
    label('From phone');
    fireEvent.click(button('Save copy in slot 1'));
    expect(parseSoccerCareerSave(localStorage.getItem(one)!)).toMatchObject({
      careerCopyName: 'From phone', importedFromFile: true, playerName: 'File player',
    });
  });

  it('retains all slots including unreadable data and offers a preview even without space', () => {
    localStorage.setItem(archive, serializeSoccerCareerSave(player('Original'), 1));
    mount();
    for (const { saveKey } of slots) localStorage.setItem(saveKey, 'unreadable');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); });
    fireEvent.click(button('Preview recovery copy 1'));
    expect(dialog().getByText(/need an empty slot/)).toBeVisible();
    expect(dialog().queryByRole('button', { name: /Save copy/ })).toBeNull();
    for (const { saveKey } of slots) expect(localStorage.getItem(saveKey)).toBe('unreadable');
  });

  it('rejects invalid bytes, foreign keys, invalid versions and blank names without writing', () => {
    const raw = serializeSoccerCareerSave(player('Original'), 1);
    localStorage.setItem(archive, raw);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    for (const source of [local('bad'), local('{"saveVersion":999}'), { ...local(raw), key: 'another-game.broken-1' }]) {
      expect(previewCareerCopy(source)).toBeNull();
      expect(createCareerCopy(localStorage, source, two, 'No')).not.toBe('copied');
    }
    expect(createCareerCopy(localStorage, local(raw), 'another-game', 'No')).toBe('failed');
    expect(createCareerCopy(localStorage, local(raw), two, '  ')).toBe('failed');
    expect(write).not.toHaveBeenCalled();
  });
});
